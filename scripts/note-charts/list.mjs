/** The charts of the list page: `id: (ask) => ({ numbers, data })`. What `ask` can give is listed at the head of sources.mjs. */
import { rollup, sum } from 'd3-array'
import { CHECKED_RUNS, OUR_SIDE, PASS_MARK, RULE_CHANGED, UNSORTED, byDate, must } from './sources.mjs'

/**
 * The 23 experiments that ran all 220 tasks, by the day each setup began. A
 * group is one setup run again, but for the first nine, which all differ. That
 * they are the same is read from their settings files by the test of this set.
 */
const GROUPS = [
  { key: 'changing', runs: ['exp003', 'exp004', 'exp005', 'exp006', 'exp007', 'exp008', 'exp009', 'exp010', 'exp011'] },
  { key: 'four', runs: ['exp017', 'exp018', 'exp019', 'exp020'] },
  { key: 'four', runs: ['exp021', 'exp022', 'exp023', 'exp024'] },
  { key: 'two', runs: ['exp013', 'exp014'] },
  { key: 'may', runs: ['exp025'] },
  { key: 'july', runs: ['exp026'] },
  { key: 'september', runs: ['exp035'] },
  { key: 'november', runs: ['exp042'] },
]
const ALL_RUNS = GROUPS.flatMap((group) => group.runs)
/** A task got stuck this often in spring: often, seldom, or never. */
const OFTEN = 10

/** The groups with their first and last day: the day the first run began and the day the last one was finished. exp042 is made of four runs of November. */
function groupsOf(run) {
  return GROUPS.map(({ key, runs }) => {
    const [first, last] = [run(runs[0]), run(runs.at(-1))]
    must(runs.every((id) => run(id).total === 220 && run(id).model === first.model), `${runs[0]}: a group is one model and all the tasks`)
    return { key, model: first.model, from: first.parts?.[0].date ?? first.date, to: last.parts?.at(-1).date ?? last.written, runs }
  })
}

/** What became of a task: 0 for a success or a finished task without a score, 1 for an own score below 5, 2 for an error. Both of the last mean that it got stuck. */
const stateOf = (one, task) => (one.recorded(task) === 'error' ? 2 : one.checked && one.byOneRule(task) === 'failed' ? 1 : 0)
/** The experiments from before May 17, whose results put the tasks in order. */
const springOf = (run) => { const spring = ALL_RUNS.map(run).filter((one) => one.early); must(spring.length === 19, `${spring.length} experiments ran in spring`); return spring }
/** How often a task got stuck in spring, by its id. */
const timesStuck = (run, tasks) => { const spring = springOf(run); return new Map(tasks().map((task) => [task.id, spring.filter((one) => stateOf(one, task.id) > 0).length])) }
/** The errors of September in which the model's answer never arrived whole: the request was refused, or the connection was lost. */
const lostInSeptember = async ({ tasks, causes }) => { const cause = await causes('exp035'); return tasks().filter((task) => ['refused', 'connection'].includes(cause(task.id))).length }

export const charts = {
  'list-runs-in-time-order': async (ask) => {
    const { run } = ask
    const groups = groupsOf(run)
    const runs = ALL_RUNS.map((id) => {
      const one = run(id)
      const count = (state) => one.covered.filter((task) => one.byOneRule(task) === state).length
      // Own score 5 or more, finished without a score, own score below 5, stopped with an error.
      const parts = one.checked ? [count('success'), 0, count('failed'), count('error')] : [0, one.success, 0, one.error]
      must(sum(parts) === 220, `${id} does not add up to 220`)
      // What was called a success at the time: with a low score too before May 17, without it after, and with no score at all since September.
      must(one.success === (!one.checked ? parts[1] : one.early ? parts[0] + parts[2] : parts[0]), `${id}: another rule for a success`)
      return { id, day: one.date, parts, success: one.success }
    })
    must(groups.every((group) => group.to.slice(0, 4) === groups[0].from.slice(0, 4)), 'the experiments are of more than one year')
    const [four] = groups.filter((group) => group.key === 'four')
    const same = four.runs.map((id) => run(id).success)
    const november = run('exp042').parts
    const first = november.filter((part) => !part.retry)
    return {
      numbers: {
        // The first and the last month of the experiments shown, so that the text stays true when another one is published.
        year: groups[0].from.slice(0, 4), from: `--${groups[0].from.slice(5, 7)}`, until: `--${groups.at(-1).to.slice(5, 7)}`,
        runs: runs.length, tasks: 220, best: 10, pass: PASS_MARK, model: four.model, least: Math.min(...same), most: Math.max(...same), azure: 'exp010',
        march: '--03', changed: RULE_CHANGED, september: '--09', november: '--11', septemberErrors: run('exp035').error, septemberLost: await lostInSeptember(ask),
        firstTry: sum(first, (part) => part.success), firstFailed: sum(first, (part) => part.error), ranAgain: sum(november, (part) => (part.retry ? part.total : 0)),
      },
      data: { groups, runs },
    }
  },

  'list-jobs-stuck': async (ask) => {
    const { run, tasks, causes } = ask
    const spring = springOf(run)
    const times = timesStuck(run, tasks)
    const jobs = rollup(tasks(), (own) => own.map((task) => times.get(task.id)), (task) => task.occupation)
    const often = [...jobs.values()].filter((own) => Math.max(...own) >= OFTEN)
    const coders = tasks().filter((task) => task.occupation === 'software-developers')
    const reasons = await Promise.all(spring.map((one) => causes(one.id)))
    // The one task the text describes: find five academic papers and sum them up in a table.
    const paper = tasks().find((task) => task.id === 'f84ea6ac')
    must(paper.occupation === 'administrative-services-managers' && times.get(paper.id) === Math.max(...jobs.get(paper.occupation)), 'the paper task is not the first of its job')
    return {
      numbers: {
        jobs: jobs.size, spring: spring.length, from: spring.map((one) => one.date).sort()[0], to: spring.map((one) => one.date).sort().at(-1), best: 10, pass: PASS_MARK, each: 5,
        often: often.length, both: often.filter((own) => Math.min(...own) <= 1).length, paper: times.get(paper.id),
        coders: sum(coders, (task) => times.get(task.id)), cut: sum(coders, (task) => reasons.filter((cause) => cause(task.id) === 'code-cut').length),
        never: tasks().filter((task) => times.get(task.id) === 0).length, always: tasks().filter((task) => times.get(task.id) === spring.length).length,
      },
      data: { spring: spring.length, pass: PASS_MARK, times: tasks().map((task) => times.get(task.id)), errors: tasks().map((task) => spring.filter((one) => stateOf(one, task.id) === 2).length) },
    }
  },

  'list-same-tasks-stuck': async (ask) => {
    const { run, tasks } = ask
    const runs = ALL_RUNS.map(run)
    const times = timesStuck(run, tasks)
    // Ties by task id: sorted by industry they would draw a staircase that is not in the data.
    const order = [...tasks()].sort((a, b) => times.get(b.id) - times.get(a.id) || a.id.localeCompare(b.id, 'en'))
    const blocks = [(count) => count >= OFTEN, (count) => count > 0 && count < OFTEN, (count) => count === 0].map((holds) => order.filter((task) => holds(times.get(task.id))))
    const stuck = (id) => blocks.map((own) => own.filter((task) => stateOf(run(id), task.id) > 0).length)
    const [may, july, september] = [stuck('exp025'), stuck('exp026'), stuck('exp035')]
    return {
      numbers: {
        tasks: tasks().length, runs: runs.length, spring: springOf(run).length, springEnd: springOf(run).map((one) => one.date).sort().at(-1), pass: PASS_MARK, ten: OFTEN, one: 1, nine: OFTEN - 1, often: blocks[0].length, never: blocks[2].length,
        may: '--05', july: '--07', september: '--09', november: '--11', mayStuck: sum(may), mayOften: may[0], julyStuck: sum(july), julyOften: july[0],
        septemberErrors: sum(september), septemberNever: september[2], septemberLost: await lostInSeptember(ask),
      },
      data: { spring: springOf(run).length, groups: groupsOf(run), days: runs.map((one) => one.date), order: order.map((task) => task.index), times: order.map((task) => times.get(task.id)), blocks: blocks.map((own) => own.length), cells: runs.map((one) => order.map((task) => stateOf(one, task.id))), unscored: runs.filter((one) => !one.checked).map((one) => one.id) },
    }
  },

  'list-why-stopped': async ({ run, tasks, causes }) => {
    const runs = byDate(CHECKED_RUNS.map(run))
    const errors = (await Promise.all(runs.map(async (one, index) => {
      const cause = await causes(one.id)
      return tasks().flatMap((task) => (cause(task.id) ? [{ task: task.index, run: index, cause: UNSORTED.includes(cause(task.id)) ? 'unsorted' : cause(task.id) }] : []))
    }))).flat()
    must(errors.length === sum(runs, (one) => one.error), 'an error has no cause')
    const byCause = rollup(errors, (own) => {
      // A task that stopped again and again for one reason has its squares side by side, the most frequent first.
      const times = rollup(own, (same) => same.length, (one) => one.task)
      return [...own].sort((a, b) => times.get(b.task) - times.get(a.task) || a.task - b.task || a.run - b.run).map(({ task, run: at }) => [task, at])
    }, (one) => one.cause)
    const sideOf = (cause) => (cause === 'wrong-guess' ? 0 : OUR_SIDE.includes(cause) ? 1 : 2)
    // The largest first, and what could not be sorted at the end.
    const rows = [...byCause].map(([cause, own]) => ({ cause, side: sideOf(cause), errors: own }))
      .sort((a, b) => Number(a.cause === 'unsorted') - Number(b.cause === 'unsorted') || b.errors.length - a.errors.length)
    const count = (side) => sum(rows, (row) => (row.side === side ? row.errors.length : 0))
    const of = (cause) => byCause.get(cause).length
    return {
      numbers: { errors: errors.length, runs: runs.length, guesses: count(0), ours: count(1), cut: of('code-cut'), unsorted: of('unsorted') },
      data: { runs: runs.map((one) => ({ id: one.id, day: one.date })), rows },
    }
  },
}
