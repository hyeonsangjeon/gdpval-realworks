/** The charts of the note on March and May (exp013 and exp025), and on what the same rule does to the runs before them. */
import { CHECKED_RUNS, PASS_MARK, RULE_CHANGED, byDate, must } from './sources.mjs'

const count = (all, holds) => all.filter(holds).length
/** The two runs in which a low score was no longer a success. */
const AFTER_THE_RULE = ['exp025', 'exp026']
/** What a task became: the groups of the squares, in the order they stand in. */
const [AT_ONCE, AFTER_RERUN, BELOW, ERROR] = [0, 1, 2, 3]

/** For each of the 220 tasks what became of it in one run, and whether its first try already passed. */
const outcomesOf = async ({ run, tasks, table }, id) => {
  const [one, { rows, row }] = [run(id), await table(id)]
  const states = tasks().map((task) => {
    const score = one.score(task.id)
    return score === null ? ERROR : score < PASS_MARK ? BELOW : row(task.id).rerun ? AFTER_RERUN : AT_ONCE
  })
  return { one, rows, states }
}

export const charts = {
  'integrity-score-dots': ({ run, tasks }) => {
    const bins = Array.from({ length: 10 }, (_, index) => index + 1)
    /** The tasks of each score, and last those that ended in an error and have none. */
    const of = (id) => { const { score } = run(id); return [...bins, null].map((wanted) => tasks().filter((task) => score(task.id) === wanted).map((task) => task.index)) }
    const [march, may] = [of('exp013'), of('exp025')]
    const below = (all) => all.slice(0, PASS_MARK - 1).flat().length
    return {
      numbers: { march: '--03', may: '--05', low: below(march), lowMay: below(may), near: march[PASS_MARK - 2].length, nearScore: PASS_MARK - 1, by: 1, pass: PASS_MARK, best: bins.length, errors: march[bins.length].length, errorsMay: may[bins.length].length },
      data: { pass: PASS_MARK, bins, march, may },
    }
  },

  'integrity-low-scores-march-to-may': ({ run, tasks }) => {
    const [march, may, again] = [run('exp013'), run('exp025'), run('exp014')]
    const isLow = (score) => score !== null && score < PASS_MARK
    // 0 stands for an error: no result, so no score.
    const lines = tasks().filter(({ id }) => isLow(march.score(id)) || isLow(may.score(id))).map(({ index, id }) => [index, march.score(id) ?? 0, may.score(id) ?? 0])
    const near = lines.filter(([, before]) => before === PASS_MARK - 1)
    const lower = lines.filter(([, before]) => before > 0 && before < PASS_MARK - 1)
    const passed = (all) => count(all, ([, , after]) => after >= PASS_MARK)
    must(again.date.slice(0, 7) === march.date.slice(0, 7) && again.early, 'exp014 ran in another month, or by the new rule')
    const nearAgain = tasks().filter(({ id }) => march.score(id) === PASS_MARK - 1 && again.score(id) >= PASS_MARK)
    return {
      numbers: { march: '--03', may: '--05', tasks: lines.length, nearScore: PASS_MARK - 1, near: near.length, nearPassed: passed(near), lowerScore: PASS_MARK - 2, lower: lower.length, lowerPassed: passed(lower), again: again.id, againPassed: nearAgain.length, pass: PASS_MARK, others: tasks().length - lines.length },
      data: { pass: PASS_MARK, lines },
    }
  },

  'integrity-four-ways-to-count': async (ask) => {
    const [march, may] = [await outcomesOf(ask, 'exp013'), await outcomesOf(ask, 'exp025')]
    must(count(may.rows, (row) => row.takenOver) === 70 && count(may.rows, (row) => row.rerun) === 86, 'exp025 was handed over in another way than the first tries are told apart by')
    /** For each way of counting the last group that is a success, in March and in May. The groups stand in one order, so every rule is one cut. */
    const ways = [[BELOW, AFTER_RERUN], [BELOW, BELOW], [AFTER_RERUN, AFTER_RERUN], [AT_ONCE, AT_ONCE]]
    const upTo = ({ states }, last) => count(states, (state) => state <= last)
    const totals = ways.map(([first, second]) => [upTo(march, first), upTo(may, second)])
    must(totals[0][0] === march.one.success && totals[0][1] === may.one.success, 'the first way does not count what the reports count')
    const [recorded, noError, passMark, firstTry] = totals
    return {
      numbers: {
        march: '--03', may: '--05', tasks: ask.tasks().length, pass: PASS_MARK, fewer: recorded[0] - recorded[1], more: passMark[1] - passMark[0],
        marchRecorded: recorded[0], mayRecorded: recorded[1], marchNoError: noError[0], mayNoError: noError[1], marchPassMark: passMark[0], mayPassMark: passMark[1], marchFirstTry: firstTry[0], mayFirstTry: firstTry[1],
      },
      data: { states: [march.states, may.states], ways, totals },
    }
  },

  'integrity-same-run-again': async (ask) => {
    const runs = await Promise.all(['exp013', 'exp014', 'exp025'].map((id) => outcomesOf(ask, id)))
    const passed = runs.map(({ states }) => states.map((state) => state === AT_ONCE))
    const patterns = new Map()
    ask.tasks().forEach((_, task) => { const key = passed.map((one) => Number(one[task])).join(''); patterns.set(key, (patterns.get(key) ?? 0) + 1) })
    // From the tasks that passed every time down to those that never did, so that in every column those that passed lie on top.
    const paths = [...patterns].sort(([a], [b]) => b.localeCompare(a, 'en')).map(([key, own]) => ({ through: [...key].map((one) => (one === '1' ? 0 : 1)), count: own }))
    const switched = (a, b) => count(ask.tasks(), (_, task) => passed[a][task] !== passed[b][task])
    const [march, again, may] = runs.map(({ one }) => one)
    // The caption says what this file says about the reasoning effort. No run read it: the value was dropped on the way to the model.
    must((await ask.settings(again.id)).condition_a.model.reasoning_effort === 'medium', 'exp014 was set to another reasoning effort')
    const [before, after] = [march, again].map(({ date }) => Date.parse(date) / 86_400_000)
    must(after - before === 4, 'the two runs of March are not four days apart')
    must(switched(0, 1) === switched(1, 2), 'the texts give one number for both steps')
    return {
      numbers: {
        march: '--03', may: '--05', first: march.id, again: again.id, later: may.id, firstDay: march.date, againDay: again.date, laterDay: may.date, pass: PASS_MARK, tasks: ask.tasks().length,
        firstPassed: count(passed[0], Boolean), againPassed: count(passed[1], Boolean), laterPassed: count(passed[2], Boolean),
        always: patterns.get('111'), never: patterns.get('000'), switched: switched(0, 1),
      },
      data: { paths },
    }
  },

  'integrity-every-earlier-run': ({ run, tasks }) => {
    const runs = byDate(CHECKED_RUNS.filter((id) => !AFTER_THE_RULE.includes(id)).map((id) => run(id)))
    must(runs.every((one) => one.early && one.total === tasks().length), 'a run of the past is not from before the new rule, or not of all tasks')
    const rows = runs.map(({ id, date, success, covered, score }) => ({ id, date, recorded: success, high: count(covered, (task) => score(task) >= PASS_MARK) }))
    const lost = rows.map((row) => row.recorded - row.high)
    const [recorded, low] = [rows.map((row) => row.recorded), lost].map((all) => all.reduce((sum, one) => sum + one, 0))
    return {
      numbers: { ruleChanged: RULE_CHANGED, may: `--${RULE_CHANGED.slice(5, 7)}`, runs: rows.length, tasks: tasks().length, pass: PASS_MARK, recorded, low, share: Number(((100 * low) / recorded).toFixed(1)), least: Math.min(...lost), most: Math.max(...lost) },
      data: { rows, subject: 'exp013' },
    }
  },
}
