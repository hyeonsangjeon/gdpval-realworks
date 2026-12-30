/**
 * What the page "Errors" has to show, worked out from errors.json alone and without
 * the functions of the page: a mistake in one of them must not be made here too.
 */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const month = (date) => MONTHS[Number(date.slice(5, 7)) - 1]
export const percent = (part, all) => { const share = (100 * part) / all; return `${share > 0 && share < 10 ? share.toFixed(1) : Math.round(share)}%` }
export const listed = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)
export const tasksIn = (count) => `${count} ${count === 1 ? 'task' : 'tasks'}`
const sum = (list) => list.reduce((total, one) => total + one, 0)

export function expected(file) {
  /** Every failure of a run with its words, sorted by reason. */
  const runs = file.runs.map((run) => ({
    ...run,
    failures: run.failed.map(([task, word]) => {
      const [id, sector, job] = file.tasks[task]
      const [said, reason] = file.words[word]
      return { id, sector: file.sectors[sector][0], job, said, at: reason, reason: file.reasons[reason].id, name: file.reasons[reason].name }
    }).sort((a, b) => a.at - b.at),
  }))
  const seen = runs.filter(({ hidden }) => !hidden)
  const full = seen.filter(({ tasks }) => tasks === file.full)
  const small = seen.filter(({ tasks }) => tasks !== file.full)
  const oldest = [...full].reverse()
  const all = full.flatMap(({ failures }) => failures)
  const count = (failures, id) => failures.filter(({ reason }) => reason === id).length
  /** The reasons that some of the failures have, in the order of the file. */
  const reasonsIn = (failures) => file.reasons.filter(({ id }) => count(failures, id) > 0).map((reason) => ({ ...reason, tasks: count(failures, reason.id) }))

  /** The four parts of a bar, with the fill that says what each of them means. */
  const parts = (run) => {
    const after = run.again?.finished ?? 0
    return [
      { id: 'atOnce', name: run.again ? 'Finished at once' : 'Finished', tasks: run.tasks - after - run.own - run.failures.length, fill: 'var(--chart-success)', soft: true },
      { id: 'after', name: 'Finished after another try', tasks: after, fill: 'var(--chart-success)' },
      { id: 'own', name: "Finished, but failed the model's own check", tasks: run.own, fill: 'var(--chart-failed)' },
      { id: 'lost', name: 'Not finished', tasks: run.failures.length, fill: 'var(--chart-error)' },
    ].filter(({ tasks }) => tasks > 0)
  }

  /** Sectors with their share over some full runs, the largest first. */
  const sectors = (some) => file.sectors.map(([name, tasks]) => {
    const failures = some.flatMap((run) => run.failures.filter(({ sector }) => sector === name))
    return { name, base: tasks * some.length, failures, reasons: reasonsIn(failures) }
  }).sort((a, b) => b.failures.length / b.base - a.failures.length / a.base || a.name.localeCompare(b.name, 'en'))

  /** Every task that some full run lost, with one place for each run, the oldest first. */
  const repeated = [...new Set(all.map(({ id }) => id))].map((id) => {
    const places = oldest.map((run) => run.failures.find((one) => one.id === id) ?? null)
    const { job, sector } = places.find(Boolean)
    return { id, job, sector, places, times: places.filter(Boolean).length }
  }).sort((a, b) => b.times - a.times || a.job.localeCompare(b.job, 'en') || a.id.localeCompare(b.id, 'en'))

  /** `KeyError (6), SyntaxError (2)`, the most frequent first, and one word for all tasks without a count. */
  const inDetail = (failures) => {
    const found = [...new Set(failures.map(({ said }) => said))].map((said) => [said, failures.filter((one) => one.said === said).length])
    return found.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en')).map(([said, times]) => (times < failures.length ? `${said} (${times})` : said)).join(', ') || '–'
  }
  /** The most frequent reason, or all that are equally frequent. */
  const mostFrequent = (failures) => {
    if (!failures.length) return '–'
    const found = reasonsIn(failures)
    const most = Math.max(...found.map(({ tasks }) => tasks))
    const names = found.filter(({ tasks }) => tasks === most).map(({ name }, at) => (at && !name.startsWith('Python') ? name[0].toLowerCase() + name.slice(1) : name))
    return names.length === 1 ? `${names[0]}, ${most} of ${failures.length}` : `${listed(names)}, ${most} each`
  }
  return { seen, full, small, oldest, all, count, reasonsIn, parts, sectors, repeated, inDetail, mostFrequent, sum }
}
