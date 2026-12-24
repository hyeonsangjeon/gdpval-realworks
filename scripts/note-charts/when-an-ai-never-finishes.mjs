/** The charts of the note on what a run of an AI with tools costs: two experiments of two other repositories. A run is one job from start to end, a call is one request to the model within it. */
import { descending, group, max, mean, median, min, sum } from 'd3-array'
import { must } from './sources.mjs'

const FACTS = 'when-an-ai-never-finishes'
const [SMALL, TEST] = ['when-reasoning-pays-off', 'benchmarks/03-tool-using-agent']
const [LARGE, FIRST] = ['prompt-compression-billing-bench', 'docs/experiment/01-preliminary-comparison']
const SETUPS = ['gpt-4o', 'none', 'low', 'medium', 'high', 'xhigh']
const WAYS = ['none', 'squeez', 'headroom', 'llmlingua']
/** Our short codes for the 33 tasks. Their names are in the word files. */
const TASKS = {
  'cancel-async-tasks': 'cancel', 'crack-7z-hash': 'archive', 'dna-assembly': 'dna-pieces', 'modernize-scientific-stack': 'climate', 'sam-cell-seg': 'cells', 'torch-tensor-parallelism': 'processes', 'extract-elf': 'binary',
  'financial-document-processor': 'invoices', 'gcode-to-text': 'printer', 'install-windows-3.11': 'windows', 'kv-store-grpc': 'store', 'log-summary-date-ranges': 'logs', 'llm-inference-batching-scheduler': 'batches', 'model-extraction-relu-logits': 'network',
  'openssl-selfsigned-cert': 'certificate', 'overfull-hbox': 'typeset', 'prove-plus-comm': 'proof', 'raman-fitting': 'spectrum', 'sqlite-with-gcov': 'database', 'vulnerable-secret': 'secret', 'video-processing': 'hurdles', 'chess-best-move': 'chess',
  'schemelike-metacircular-eval': 'interpreter', 'build-pov-ray': 'graphics', 'dna-insert': 'dna-change', 'feal-differential-cryptanalysis': 'cipher-key',
  'feal-linear-cryptanalysis': 'cipher', 'tune-mjcf': 'simulation', 'circuit-fibsqrt': 'gates', 'winning-avg-corewars': 'battles', 'make-mips-interpreter': 'emulator', 'polyglot-rust-c': 'two-languages', 'rstan-to-pystan': 'statistics',
}
const GRADES = ['passed', 'not-passed', 'no-grade']

const round = (value, digits = 0) => Number(value.toFixed(digits))
const share = (part, whole, digits = 0) => round((part / whole) * 100, digits)
/** An amount as a text prints it, with its zeros. */
const usd = (value, digits = 2) => value.toFixed(digits)

// ── The small test. All its amounts are dollars for 1,000 runs like it. ──

/** Each run with what it cost, split by what the money was for. */
const smallRuns = ({ prices, short_runs: rows }) => rows.map(([question, setup, attempt, calls, uses, first, again, later, written, hidden, points]) => {
  const [read, wrote] = prices[setup === 'gpt-4o' ? 'gpt-4o' : 'gpt-5.2']
  const paid = { first: (first * read) / 1000, again: (again * read) / 1000, later: (later * read) / 1000, written: (written * wrote) / 1000, hidden: (hidden * wrote) / 1000 }
  return { question, setup: SETUPS.indexOf(setup), attempt, calls, uses, first, hidden, points, paid, cost: sum(Object.values(paid)), passed: points === 2, known: calls > 0 }
})
/** How much of the differences in cost goes with which group a run is in: the part between the groups. */
const explained = (runs, by) => {
  const all = mean(runs, (run) => run.cost)
  return sum(group(runs, by).values(), (own) => own.length * (mean(own, (run) => run.cost) - all) ** 2) / sum(runs, (run) => (run.cost - all) ** 2)
}
/** The steps of "how much" in dollars for 1,000 runs. No cost lies near one of them. */
const STEPS = [2, 3.5, 5.5, 8, 11]

// ── The computer tasks, in dollars for one run ──

const paidFor = ([read, discount, wrote], tokens, discounted, written) => ({ full: ((tokens - discounted) * read) / 1e6, again: (discounted * discount) / 1e6, written: (written * wrote) / 1e6 })
/** All 123 runs whose cost is published one by one: 104 in the table, ten of four more tasks, and nine that an accident ended. */
function computerRuns({ prices, tasks, graded, others, cut_off: cutOff }) {
  const price = prices['gpt-5.4']
  const known = (task, way, calls, tokens, discounted, written, grade, more) => { const paid = paidFor(price, tokens, discounted, written); return { task: TASKS[task], way, calls, read: tokens, written, grade, paid, cost: sum(Object.values(paid)), ...more } }
  const table = graded.map(([task, way, calls, tokens, discounted, written, passed, , pieces, before, after]) => known(tasks[task], way, calls, tokens, discounted, written, passed ? 0 : 1, { pieces, removed: before - after, inTable: true }))
  const codeOf = (way) => ['none', 'squeez', 'Headroom', 'LLMLingua-2'].indexOf(way)
  const more = others.map(([task, way, calls, tokens, discounted, written, end, minutes]) => known(task, codeOf(way), calls, tokens, discounted, written, GRADES.indexOf(end), { minutes }))
  const lost = cutOff.map(([task, way, calls, cost, why]) => ({ task: TASKS[task], way: codeOf(way), calls, cost, grade: 2, why }))
  const all = [...table, ...more, ...lost].map((run, id) => ({ id, ...run }))
  must(all.length === 123 && all.every((run) => run.task && run.way >= 0 && run.grade >= 0 && run.cost > 0), 'a run of the computer tasks has no task, no way, no end or no cost')
  return all
}
const amountOf = (runs) => sum(runs, (run) => run.cost)

export const charts = {
  'agent-same-task-other-runs': async ({ facts, recordsIn }) => {
    const recorded = await facts(FACTS)
    recordsIn(LARGE, FIRST)
    const all = computerRuns(recorded)
    const { waited } = recorded
    const rows = [...group(all, (run) => run.task)].filter(([, runs]) => runs.some((run) => run.grade === 2)).map(([task, runs]) => ({ task, runs, graded: runs.filter((run) => run.grade < 2), open: runs.filter((run) => run.grade === 2) }))
    const [both, alone] = [rows.filter((row) => row.graded.length), rows.filter((row) => !row.graded.length)]
    must(both.every((row) => min(row.open, (run) => run.cost) > max(row.graded, (run) => run.cost)), 'a run without a grade cost less than a graded one of its task')
    must(alone.every((row) => row.runs.length === 1), 'a task without any grade has several runs')
    both.sort((a, b) => descending(max(a.open, (run) => run.cost), max(b.open, (run) => run.cost)))
    // Six were done again in the same way, and the second time there was a grade.
    const again = all.filter((run) => run.why).flatMap((run) => { const other = all.find((one) => one.inTable && one.task === run.task && one.way === run.way); return other ? [run.cost / other.cost] : [] })
    const values = (runs) => [...runs].sort((a, b) => a.cost - b.cost).map((run) => [run.id, round(run.cost, 4), run.grade])
    const shown = rows.flatMap((row) => row.runs)
    return {
      numbers: {
        tasks: rows.length, both: both.length, alone: alone.length, runs: shown.length, open: shown.filter((run) => run.grade === 2).length, graded: shown.filter((run) => run.grade < 2).length, three: 3,
        again: again.length, low: round(min(again)), high: round(max(again)), missing: sum(Object.values(recorded.cut_off_without_cost)),
        least: round(min(both.flatMap((row) => row.open), (run) => run.cost), 2), most: usd(max(shown, (run) => run.cost)),
      },
      data: {
        rows: [...both.map((row) => ({ task: row.task, values: values(row.runs) })), { task: 'alone', values: values(alone.flatMap((row) => row.runs)) }],
        runs: Object.fromEntries(shown.map((run) => [`r${run.id}`, { task: run.task, calls: run.calls, why: run.why ?? (run.grade < 2 ? null : run.task === TASKS[waited.task] && run.calls === waited.call ? 'one-answer' : 'we-stopped-it') }])),
      },
    }
  },

  'agent-one-run-call-by-call': async ({ facts, recordsIn }) => {
    const recorded = await facts(FACTS)
    recordsIn(SMALL, TEST)
    const [read, wrote] = recorded.prices['gpt-5.2']
    const rows = recorded.examples.map(([question, , , calls]) => ({
      question,
      calls: calls.map(([tokens, written], index) => {
        const before = index ? Math.min(tokens, calls[index - 1][0]) : 0
        return { again: round((before * read) / 1000, 4), first: round(((tokens - before) * read) / 1000, 4), written: round((written * wrote) / 1000, 4), tokens: [before, tokens - before, written] }
      }),
    }))
    const costOf = (row, key) => sum(row.calls, (call) => (key ? call[key] : call.again + call.first + call.written))
    const longest = rows.at(-1)
    must(longest.calls.length === 5 && rows.every((row, index) => !index || costOf(row) > costOf(rows[index - 1])), 'the questions do not stand in the order of their cost')
    must(rows.every((row) => row.calls.slice(1).every((call) => call.again > call.first && call.again > call.written)), 'a later call pays most for something else than text sent before')
    const all = smallRuns(recorded)
    must(all.every((run) => run.known || run.cost === 0) && recorded.examples.every(([question, , , calls]) => all.some((run) => run.question === question && run.calls === calls.length)), 'the examples are not among the runs')
    const words = recorded.questions.filter(([question]) => rows.some((row) => row.question === question)).map(([, , count]) => count)
    const firstCalls = rows.map((row) => row.calls[0].tokens[1])
    return {
      numbers: {
        questions: rows.length, per: 1000, words: Math.max(...words), low: min(firstCalls), high: max(firstCalls), five: longest.calls.length, rounds: longest.calls.length - 1, inFive: share(costOf(longest, 'again'), costOf(longest)),
        runs: all.length, inAll: share(sum(all, (run) => run.paid.again), amountOf(all)),
        // The questions themselves have numbers in them.
        sum: 241000, percent: '17.3', cut: 7,
        ...Object.fromEntries(rows.flatMap((row, index) => [[`cost${'ABCD'[index]}`, usd(costOf(row))], [`calls${'ABCD'[index]}`, row.calls.length]])),
      },
      data: { rows: rows.map((row) => ({ ...row, cost: usd(costOf(row)) })) },
    }
  },

  'agent-360-runs': async ({ facts, recordsIn }) => {
    const recorded = await facts(FACTS)
    recordsIn(SMALL, TEST)
    const all = smallRuns(recorded)
    const step = (run) => STEPS.filter((bound) => run.cost >= bound).length
    const known = all.filter((run) => run.known)
    const [once, twice] = [1, 2].map((calls) => all.filter((run) => run.calls === calls))
    must(known.filter((run) => step(run) === 0).length === once.length && once.every((run) => step(run) === 0) && known.filter((run) => step(run) === 1).length === twice.length && twice.every((run) => step(run) === 1), 'the two cheapest steps are not the runs with one call and those with two')
    const newer = known.filter((run) => run.setup > 0)
    const kinds = recorded.questions.map(([, expected]) => Math.min(expected, 2))
    must(kinds.every((kind, index) => !index || kind >= kinds[index - 1]), 'the questions do not stand by how many tools they need')
    const average = (setup, wanted) => mean(all.filter((run) => run.setup === setup && wanted(kinds[run.question - 1])), (run) => run.cost)
    const more = (wanted) => round((average(5, wanted) / average(1, wanted) - 1) * 100)
    const missed = all.filter((run) => !run.passed)
    const hard = [...new Set(missed.map((run) => run.question))]
    must(hard.length === 2, `the runs that did not pass belong to ${hard.length} questions`)
    return {
      numbers: {
        runs: all.length, questions: kinds.length, setups: SETUPS.length, tries: 3, per: 1000, model: 'gpt-5.2', older: 'gpt-4o',
        once: once.length, twice: twice.length, counted: newer.length, byCalls: share(explained(newer, (run) => run.calls), 1), bySetup: share(explained(newer, (run) => run.setup), 1),
        several: kinds.filter((kind) => kind === 2).length, others: kinds.filter((kind) => kind < 2).length, moreSeveral: more((kind) => kind === 2), moreOthers: more((kind) => kind < 2),
        missed: missed.length, hard: hard.length, empty: all.length - known.length,
        stepA: STEPS[0], stepB: usd(STEPS[1], 1), stepC: usd(STEPS[2], 1), stepD: STEPS[3], stepE: STEPS[4],
        sum: 241000, percent: '17.3', one: 1, left: 4567, right: 8923, root: '2025', people: '12.5', cut: 7,
      },
      data: {
        blocks: [0, 1, 2].map((kind) => kinds.filter((one) => one === kind).length), hard,
        // For each setup its 60 runs, question by question: the step of the cost (null: not recorded), the cost, the calls and the points out of 2. The average is one of the runs whose cost is known.
        setups: SETUPS.map((setup, place) => ({ setup, runs: all.filter((run) => run.setup === place).map((run) => [run.known ? step(run) : null, round(run.cost, 4), run.calls, run.points]), average: usd(mean(known.filter((run) => run.setup === place), (run) => run.cost)), passed: all.filter((run) => run.setup === place && run.passed).length })),
      },
    }
  },

  'agent-one-question': async ({ facts, recordsIn }) => {
    const recorded = await facts(FACTS)
    recordsIn(SMALL, TEST)
    const all = smallRuns(recorded)
    const own = recorded.question_18.map(([, setup, attempt, uses, points], task) => {
      const [first, second, ...rest] = uses
      const calculator = !uses.length ? 3 : second === 'found' && rest[0] === 'refused' && rest[1] === 'calculated' ? 0 : second === 'found' && rest[0] === 'calculated' ? 1 : 2
      return { task, setup: SETUPS.indexOf(setup), attempt, points, uses, through: [uses.length ? 0 : 1, !uses.length ? 2 : second === 'found' ? 0 : 1, calculator, points === 2 ? 0 : points === 1 ? 1 : 2] }
    })
    const begun = own.filter((run) => run.uses.length)
    must(begun.every((run) => run.uses[0] === 'nothing') && recorded.searched.first.length === 1 && !recorded.searched.title.includes(recorded.searched.first[0]), 'a first search found something, or the searches were not alike')
    const found = begun.filter((run) => run.uses[1] === 'found')
    const refused = found.filter((run) => run.uses.includes('refused'))
    const without = all.filter((run) => run.setup > 0 && run.question !== 18)
    must(without.every((run) => run.passed), 'another question was missed too')
    const dearest = all.reduce((most, run) => (run.cost > most.cost ? run : most))
    must(dearest.question === 18, 'the most expensive run belongs to another question')
    // From the top down, one colour together, so that the lines cross as little as they can.
    const order = [...own].sort((a, b) => a.through[0] - b.through[0] || a.through[1] - b.through[1] || a.through[2] - b.through[2] || a.through[3] - b.through[3] || a.task - b.task)
    const paths = [...group(order, (run) => run.through.join()).values()].map((runs) => ({ through: runs[0].through, tasks: runs.map((run) => run.task) }))
    return {
      numbers: {
        runs: own.length, begun: begun.length, stopped: own.length - begun.length, found: found.length, refused: refused.length, passed: own.filter((run) => run.points === 2).length, missed: own.filter((run) => run.points < 2).length,
        // One call for each tool the answer sheet expects and one for the answer.
        needed: recorded.questions.find(([question]) => question === 18)[1] + 1, took: max(all, (run) => run.calls), model: 'gpt-5.2', older: 'gpt-4o', others: without.length, thinking: dearest.hidden, cut: 7,
      },
      data: { paths, runs: own.map((run) => [run.setup, run.attempt]), setups: SETUPS },
    }
  },

  'agent-text-removed': async ({ facts, recordsIn }) => {
    const recorded = await facts(FACTS)
    recordsIn(LARGE, FIRST)
    const table = computerRuns(recorded).filter((run) => run.inTable)
    const plain = new Map(table.filter((run) => run.way === 0).map((run) => [run.task, run]))
    const against = table.filter((run) => run.way > 0).map((run) => { const before = plain.get(run.task); return { ...run, before, times: run.cost / before.cost, less: run.removed / (run.read + run.removed) } })
    const rows = [against.filter((run) => !run.pieces), against.filter((run) => run.pieces && run.less < 0.01), against.filter((run) => run.less >= 0.01)]
    must(sum(rows, (row) => row.length) === against.length, 'a run stands in no row')
    const [untouched, shortened] = [rows[0], rows.slice(1).flat()]
    const cheaper = (row) => row.filter((run) => run.times < 1).length
    const least = min(rows[2], (run) => run.less)
    const [pieces, after] = recorded.large_published.pieces
    const removed = sum(shortened, (run) => run.removed)
    must(removed === pieces - after, 'the pieces do not add up to what is published')
    const highest = untouched.reduce((most, run) => (run.times > most.times ? run : most))
    must(against.every((run) => run.times <= highest.times), 'the widest gap is not in the first row')
    return {
      numbers: {
        two: 2, three: 3, untouched: untouched.length, cheaper: cheaper(untouched), dearer: untouched.length - cheaper(untouched), most: round(highest.times), shortened: shortened.length, cut: share(removed, pieces), all: share(removed, sum(shortened, (run) => run.read + run.removed), 1).toFixed(1),
        cents: round((removed * recorded.prices['gpt-5.4'][0]) / 1e4), under: 1, low: share(least, 1, 1), high: share(max(rows[2], (run) => run.less), 1), runs: against.length,
        few: rows[1].length, more: rows[2].length, ...Object.fromEntries(rows.flatMap((row, index) => [[`less${'ABC'[index]}`, cheaper(row)], [`more${'ABC'[index]}`, row.length - cheaper(row)]])),
      },
      data: {
        rows: rows.map((row) => ({ values: row.map((run) => [run.id, round(run.times, 3)]), middle: round(median(row, (run) => run.times), 3) })), highest: highest.id,
        runs: Object.fromEntries(against.map((run) => [`r${run.id}`, { task: run.task, way: WAYS[run.way], cost: usd(run.cost, run.cost < 0.1 ? 3 : 2), before: usd(run.before.cost, run.before.cost < 0.1 ? 3 : 2), calls: run.calls, callsBefore: run.before.calls }])),
      },
    }
  },

  'agent-what-the-money-bought': async ({ facts, recordsIn }) => {
    const recorded = await facts(FACTS)
    recordsIn(LARGE, 'data/experiment')
    const own = computerRuns(recorded).filter((run) => run.minutes !== undefined).sort((a, b) => a.calls - b.calls)
    const [graded, open] = [own.filter((run) => run.grade < 2), own.filter((run) => run.grade === 2)]
    must(own.length === 10 && max(graded, (run) => run.calls) < min(open, (run) => run.calls), 'a run with a grade called the model more often than one without')
    const passed = graded.filter((run) => run.grade === 0)
    must(passed.every((run) => run.way > 0) && open.some((run) => run.way > 0), 'the shortening programs were on in other runs')
    const all = (runs, key) => sum(runs, (run) => run.paid[key])
    // One call never got an answer, and nobody knows what it would have cost.
    const answers = sum(open, (run) => run.calls) - 1
    const [read, discounted] = [sum(open, (run) => run.read), sum(recorded.others.filter(([, , , , , , end]) => end === 'no-grade'), ([, , , , tokens]) => tokens)]
    const longest = own.at(-1)
    must(longest.way > 0, 'the longest run had no shortening program')
    // Nothing is ever taken out of the history, so what is new in a whole run is what its last call read. The text at the full price is many times that.
    must(open.every((run) => (run.paid.full * 1e6) / recorded.prices['gpt-5.4'][0] > 30 * (run.read / run.calls)), 'the text at the full price could have been new')
    return {
      numbers: {
        tasks: new Set(own.map((run) => run.task)).size, runs: own.length, open: open.length, usd: usd(amountOf(open)), reading: share(all(open, 'full') + all(open, 'again'), amountOf(open)), tokens: round(read / answers), written: round(sum(open, (run) => run.written) / answers),
        old: share(discounted, read), tenth: 10, two: 2, oldCost: share(all(open, 'again'), amountOf(open)), restCost: share(all(open, 'full'), amountOf(open)), passed: passed.length, most: longest.calls, hundred: 100,
        fewest: own[0].calls, fewestShare: share(own[0].paid.written, own[0].cost), mostShare: share(longest.paid.written, longest.cost),
      },
      data: { rows: own.map((run) => ({ task: run.task, calls: run.calls, cost: usd(run.cost), grade: GRADES[run.grade], way: WAYS[run.way], shares: ['full', 'again', 'written'].map((key) => share(run.paid[key], run.cost, 1)) })) },
    }
  },

  'agent-where-to-stop': async ({ facts, recordsIn }) => {
    const recorded = await facts(FACTS)
    recordsIn(LARGE, FIRST)
    const all = computerRuns(recorded)
    const own = all.filter((run) => run.calls)
    const stops = [5, 10, 15, 20, 24, 30, 40, 50, 60, 70, 80, 100, 150, 200, 300, 500, 900].map((limit) => {
      const cut = own.filter((run) => run.calls > limit)
      return { limit, cut: cut.length, by: GRADES.map((_, grade) => cut.filter((run) => run.grade === grade).length), paid: GRADES.map((_, grade) => usd(amountOf(cut.filter((run) => run.grade === grade)))), usd: usd(amountOf(cut)) }
    })
    const { calls: chosen } = recorded.rule
    must(chosen === recorded.limits_off.calls, 'the new limit is another one than the old')
    const ours = stops.find((stop) => stop.limit === chosen)
    const passes = own.filter((run) => run.grade === 0).map((run) => run.calls).sort((a, b) => a - b)
    const open = own.filter((run) => run.minutes)
    must(open.length === 5 && open.every((run) => run.calls > chosen), 'the limit would not have stopped every run that never finished')
    must(ours.by[0] === 1, 'the limit cuts off another number of passes than one')
    const early = 24
    return {
      numbers: { runs: own.length, limit: chosen, cut: ours.cut, money: share(Number(ours.usd), amountOf(own)), passes: passes.length, early, quick: passes.filter((calls) => calls <= early).length, open: open.length, last: passes.at(-1), all: usd(amountOf(own)), unknown: all.length - own.length, three: 3 },
      data: {
        points: own.map((run) => [run.id, run.calls, round(run.cost, 4), run.grade]), start: stops.indexOf(ours), stops, total: GRADES.map((_, grade) => own.filter((run) => run.grade === grade).length),
        runs: Object.fromEntries(own.map((run) => [`r${run.id}`, run.task])),
      },
    }
  },
}
