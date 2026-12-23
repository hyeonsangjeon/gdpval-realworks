import files from '../../generated/note-charts/list.json'
import { jobCells, stackedRows, stateMap } from '../../components/notes/charts/forms'
import { causeRows, unbroken } from '../../components/notes/charts/forms/causeRows'
import { say } from '../../components/notes/charts/view'
import { charts as korean } from '../ko/charts/list'
import { charts as english } from '../en/charts/list'
import { listCharts, type Common } from './define'

/** When a group of experiments ran: a day, a stretch within a month, or a longer one. */
const daysOf = ({ from, to }: { from: string; to: string }, marks: { span: string; spanInMonth: string }, show: Common['show']) => (
  from === to ? show(from)
    : from.slice(0, 7) === to.slice(0, 7) ? say(marks.spanInMonth, { from: show(from), to: Number(to.slice(8)) })
      : say(marks.span, { from: show(from), to: show(to) })
)
/** When one experiment ran, on one line of a table. One that is a group by itself has all of its days. */
const dayOf = (id: string, day: string, groups: readonly { from: string; to: string; runs: readonly string[] }[], marks: Parameters<typeof daysOf>[1], show: Common['show']) => {
  const alone = groups.find((group) => group.runs.length === 1 && group.runs[0] === id)
  return unbroken(alone ? daysOf(alone, marks, show) : show(day))
}
/** How often a task got stuck, in six steps: from … to. */
const STEPS = [[0, 0], [1, 2], [3, 5], [6, 9], [10, 14], [15, 19]] as const

/** The charts of the list page. Where each one stands is in `at`, by the names in `LIST_PLACES`. */
export default listCharts(files, korean, english, {
  'list-runs-in-time-order': {
    at: ['before-questions', 'timeline'],
    view: ({ groups, runs }, { labels, marks }, { text, show, states }) => {
      const [low] = states('failed')
      const what: Record<string, string> = { changing: labels.changing, four: labels.four, two: labels.two, may: labels.may, july: labels.july, september: labels.september, november: labels.november }
      const rules: Record<string, { name: string; note: string }> = { may: { name: labels.changed, note: labels.changedNote }, september: { name: labels.later, note: labels.laterNote } }
      /** What a reader has to know about one experiment before the number is compared with another. */
      const more: Record<string, string> = { exp010: labels.azureRule, exp035: labels.lost, exp042: labels.firstTry }
      const parts = [{ role: 'success' as const, look: 'soft' as const, name: labels.high }, { role: 'none' as const, look: 'framed' as const, name: labels.unscored }, low, { role: 'error' as const, name: labels.stopped }]
      const rows = groups.flatMap((group) => group.runs.map((id) => ({ ...(runs.find((run) => run.id === id) ?? runs[0]), group, first: id === group.runs[0], model: show(group.model) })))
      return stackedRows({
        rows: rows.map(({ id, day, parts: own, success, group, first, model }) => ({
          name: id, parts: own, line: success, end: String(success), cells: [dayOf(id, day, groups, marks, show), model],
          group: first ? { name: daysOf(group, marks, show), note: say(marks.setup, { model, what: what[group.key] }) } : undefined,
          rule: first ? rules[group.key] : undefined,
        })),
        parts, lineName: labels.line, endName: labels.success,
        slots: (row) => ({
          day: dayOf(rows[row].id, rows[row].day, groups, marks, show), model: rows[row].model,
          // With its own sign between name and number: "Own score below 5 40" could be read as one number.
          parts: rows[row].parts.map((count, part) => (count ? say(marks.part, { state: parts[part].name, count }) : '')).join(''),
          more: more[rows[row].id] ? say(marks.more, { note: more[rows[row].id] }) : '',
        }),
        mark: marks, tableHead: [text.experiment, text.day_of, text.model, ...parts.map((part) => part.name), labels.line],
      })
    },
  },
  'list-jobs-stuck': {
    at: 'after-notes',
    view: ({ spring, pass, times, errors }, { labels, marks }, { text, industries, taskName, show }) => {
      const cells = jobCells({
        groups: industries.map((industry) => ({
          name: industry.name,
          jobs: industry.jobs.map((job) => {
            // The most often stuck first, so that a job is read from left to right.
            const own = [...job.tasks].sort((a, b) => times[b] - times[a] || a - b)
            return { name: job.name, short: job.short, cells: own.map((task) => ({ task, state: STEPS.findIndex(([, to]) => times[task] <= to), text: String(times[task]) })), more: [own.reduce((all, task) => all + times[task], 0)] }
          }),
        })),
        states: STEPS.map(([from, to], step) => ({ amount: step + Number(step > 0), name: from === to ? show(from) : `${show(from)}–${show(to)}` })),
        legendTitle: labels.times, hint: text.tapForJob, taskName,
        slots: (task) => ({ runs: spring, errors: errors[task], low: times[task] - errors[task], pass }),
        mark: marks, tableHead: [text.job, text.sector, labels.five, text.sum],
      })
      // The five numbers of a job stay on one line of the table.
      return { ...cells, table: { ...cells.table, rows: cells.table.rows.map(([job, industry, five, all]) => [job, industry, unbroken(String(five)), all]) } }
    },
  },
  'list-same-tasks-stuck': {
    at: 'after-questions',
    view: ({ spring, groups, days, order, times, blocks, cells, unscored }, { labels, marks }, { text, show, states, taskName }) => {
      const [low] = states('failed')
      const error = { role: 'error' as const, name: labels.stopped }
      const short = [labels.oftenShort, labels.someShort, labels.neverShort]
      const ids = groups.flatMap((group) => group.runs)
      const starts = blocks.map((_, block) => blocks.slice(0, block).reduce((all, count) => all + count, 0))
      const map = stateMap({
        states: [{ role: 'context', name: labels.fine, quiet: true }, low, error, { role: 'none', name: labels.finished, quiet: true }],
        columns: order.map(taskName), rowNames: false,
        blocks: blocks.map((columns, index) => ({ columns, name: [labels.often, labels.some, labels.never][index], short: short[index], note: say(marks.tasks, { count: columns }) })),
        // One dashed line: under it stand the experiments that took no part in the order of the tasks.
        groups: groups.map((group) => ({ rows: group.runs.length, name: daysOf(group, marks, show), note: show(group.model), rule: group.runs[0] === ids[spring] })),
        rows: ids.map((id, row) => ({ name: id, cells: cells[row].map((state) => (state === 0 && unscored.includes(id) ? 3 : state)), values: times, outlined: unscored.includes(id) })),
        mark: marks, tableHead: [text.experiment, low.name, labels.stopped],
      })
      return {
        ...map,
        legend: [low, error, { role: 'none', name: labels.unscored }],
        // How many tasks of each block got stuck in each experiment: what the drawing shows at a glance.
        table: {
          head: [text.experiment, text.day_of, ...blocks.map((count, index) => say(marks.head, { name: short[index], count })), labels.errors],
          rows: ids.map((id, row) => [
            id, dayOf(id, days[row], groups, marks, show),
            ...blocks.map((count, block) => cells[row].slice(starts[block], starts[block] + count).filter((state) => state > 0).length),
            String(cells[row].filter((state) => state === 2).length),
          ]),
        },
      }
    },
  },
  'list-why-stopped': {
    at: 'end',
    view: ({ runs, rows }, { labels, marks }, { cause, taskName, show }) => {
      const nameOf = (code: string) => (code === 'unsorted' ? labels.unsorted : cause(code))
      // The one cause of the first group is its heading already, so its row says what was guessed.
      const groups = [{ name: cause('wrong-guess'), role: 'a' as const }, { name: labels.ours, role: 'b' as const }, { name: labels.rest, role: 'context' as const }]
      return causeRows({
        groups: groups.map(({ name, role }, side) => ({
          name, state: { role, name },
          rows: rows.filter((row) => row.side === side).map((row) => ({
            name: side === 0 ? labels.guessed : nameOf(row.cause),
            items: row.errors.map(([task, run]) => {
              const times = row.errors.filter(([other]) => other === task).length
              return { task, slots: { why: nameOf(row.cause), run: runs[run].id, day: show(runs[run].day), again: say(row.cause === 'unsorted' ? marks.unsortedAgain : marks.again, { times }) } }
            }),
          })),
        })),
        taskName, mark: marks,
        table: {
          head: [labels.cause, labels.group, labels.errors, labels.different],
          rows: rows.map((row) => [nameOf(row.cause), [labels.guess, labels.ours, labels.rest][row.side], row.errors.length, String(new Set(row.errors.map(([task]) => task)).size)]),
        },
      })
    },
  },
})
