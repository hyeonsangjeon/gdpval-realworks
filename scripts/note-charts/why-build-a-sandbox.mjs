/** The charts of the note on the places where the model's code ran. In this note a is our server, b Azure and c the sandbox. */
import { max, mean, median, rollup, sum } from 'd3-array'
import { PASS_MARK, RULE_CHANGED, must } from './sources.mjs'

const tenth = (value) => Number(value.toFixed(1))
/** A change between two times as a reader finds it who takes one printed time from the other. */
const between = (from, to) => tenth(tenth(to) - tenth(from))

/** Groups of the errors up to March 5, in the order of their signs. Whatever has no group of its own is the last. */
const GROUPS = ['wrong-guess', 'code-cut', 'libreoffice', 'confidence', 'other']

export const charts = {
  'sandbox-azure-time': async ({ tasks, table }) => {
    const [server, again, azure] = await Promise.all(['exp008', 'exp011', 'exp010'].map(table))
    const secondsOf = (run) => tasks().map((task) => run.row(task.id).seconds)
    const domain = [-30, 60]
    const change = (run) => {
      const [before, after] = [secondsOf(server), secondsOf(run)]
      const exact = after.map((value, task) => value - before[task])
      const drawn = after.map((value, task) => between(before[task], value))
      must(exact.every((value, task) => Math.sign(value) === Math.sign(drawn[task])), 'rounding turns a longer time into a shorter one')
      return {
        seconds: after.map(tenth), middle: tenth(median(exact)),
        longer: exact.filter((value) => value > 0).length, shorter: exact.filter((value) => value < 0).length,
        even: exact.filter((value) => value === 0).length, off: exact.filter((value) => value < domain[0] || value > domain[1]).length,
      }
    }
    const rows = [change(again), change(azure)]
    must(rows[1].even === 0, 'a task took exactly as long in Azure')
    return {
      numbers: {
        tasks: tasks().length, longer: rows[1].longer, shorter: rows[1].shorter, sameLonger: rows[0].longer, sameShorter: rows[0].shorter,
        even: rows[0].even, offAbove: rows[0].off, offBelow: rows[1].off, server: 'exp008', again: 'exp011', azure: 'exp010',
      },
      data: { domain, first: secondsOf(server).map(tenth), rows },
    }
  },

  'sandbox-azure-scores': ({ run, tasks }) => {
    const [server, azure, again] = ['exp008', 'exp010', 'exp011'].map(run)
    const steps = [null, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    const place = (one, task) => { const found = steps.indexOf(one.score(task.id)); must(found >= 0, `${one.id} has a score that is not on the axis`); return found }
    const counts = rollup(tasks(), (own) => own.length, (task) => place(server, task), (task) => place(azure, task))
    const pairs = [...counts].flatMap(([i, row]) => [...row].map(([j, count]) => [i, j, count])).sort((a, b) => a[0] - b[0] || a[1] - b[1])
    const line = steps.indexOf(PASS_MARK)
    const count = (one, other, holds) => tasks().filter((task) => holds(place(one, task) >= line, place(other, task) >= line)).length
    const [both, serverOnly, azureOnly] = [count(server, azure, (a, b) => a && b), count(server, azure, (a, b) => a && !b), count(server, azure, (a, b) => !a && b)]
    return {
      numbers: {
        pass: PASS_MARK, tasks: tasks().length, both, serverOnly, azureOnly, neither: count(server, azure, (a, b) => !a && !b),
        serverAll: both + serverOnly, azureAll: both + azureOnly,
        firstOnly: count(server, again, (a, b) => a && !b), againOnly: count(server, again, (a, b) => !a && b),
        server: 'exp008', azure: 'exp010', again: 'exp011', may: `--${RULE_CHANGED.slice(5, 7)}`,
      },
      data: { steps: steps.slice(1), pairs, line },
    }
  },

  'sandbox-what-stopped': async ({ run, tasks, causes }) => {
    // All runs of the 220 tasks up to March 5, our server first and by date, then the one in Azure.
    const ids = ['exp003', 'exp004', 'exp005', 'exp006', 'exp007', 'exp008', 'exp009', 'exp011', 'exp010']
    const why = await Promise.all(ids.map(causes))
    const groupOf = (cause) => (cause === null ? -1 : GROUPS.includes(cause) ? GROUPS.indexOf(cause) : GROUPS.length - 1)
    const stopped = tasks().map((task) => {
      const cells = why.map((of) => groupOf(of(task.id)))
      const times = GROUPS.map((_, group) => cells.filter((cell) => cell === group).length)
      // A task stands with the kind that stopped it most often. Between two of the same number the first sign wins.
      return { task: task.index, excel: task.given.includes('xlsx'), cells, times, all: sum(times), group: times.indexOf(max(times)) }
    }).filter((one) => one.all > 0)
      .sort((a, b) => a.group - b.group || b.times[b.group] - a.times[a.group] || b.all - a.all || a.cells.findIndex((cell) => cell >= 0) - b.cells.findIndex((cell) => cell >= 0) || a.task - b.task)
    const guessed = stopped.filter((one) => one.times[0] > 0)
    must(guessed.every((one) => one.excel && one.group === 0), 'a wrong guess about a file in a task without an Excel file, or outside its group')
    const more = stopped.map((one) => one.cells[ids.indexOf('exp011')]).filter((cell) => cell >= 0)
    return {
      numbers: {
        tasks: stopped.length, errors: sum(stopped, (one) => one.all), guesses: sum(guessed, (one) => one.times[0]), excel: guessed.length,
        moreTools: 'exp011', moreErrors: more.length, moreGuesses: more.filter((cell) => cell === 0).length,
        servers: ids.length - 1,
      },
      data: {
        runs: ids.map((id) => ({ id, date: run(id).date })), groups: GROUPS.map((code, group) => ({ code, tasks: stopped.filter((one) => one.group === group).length })),
        tasks: stopped.map((one) => one.task), cells: ids.map((_, row) => stopped.map((one) => one.cells[row])),
      },
    }
  },

  'sandbox-three-runs': ({ run, tasks }) => {
    const runs = ['exp025', 'exp026', 'exp027'].map(run)
    const at = new Map(tasks().map((task) => [task.id, task.index]))
    const STATES = ['success', 'failed', 'error']
    /** 0 succeeded in May, 1 changed and stayed so without the sandbox, 2 changed only in it, 3 failed in May and in the sandbox. */
    const kindOf = ([may, sandbox, later]) => (may === 0 ? 0 : sandbox !== 0 ? 3 : later === 0 ? 1 : 2)
    const paths = runs[2].covered.map((task) => {
      const through = runs.map((one) => STATES.indexOf(one.recorded(task)))
      return { task: at.get(task), through, scores: runs.map((one) => one.score(task)), kind: kindOf(through) }
    }).sort((a, b) => a.kind - b.kind || a.through.join('').localeCompare(b.through.join(''), 'en') || a.task - b.task)
    const count = (kind) => paths.filter((path) => path.kind === kind).length
    const day = (date) => Number(date.slice(-2))
    return {
      numbers: {
        tasks: paths.length, saved: count(1) + count(2), also: count(1), only: count(2), rest: count(0) + count(3),
        may: '--05', july: '--07', first: day(runs[1].date), last: day(runs[1].written), later: runs[2].date, mayRun: 'exp025', sandboxRun: 'exp026', laterRun: 'exp027',
      },
      data: { paths },
    }
  },

  'sandbox-nineteen-times': async ({ tasks, run, table }) => {
    const [sandbox, server] = await Promise.all(['exp026', 'exp027'].map(table))
    const at = new Map(tasks().map((task) => [task.id, task.index]))
    const both = run('exp027').covered.filter((task) => sandbox.row(task).status === 'success' && server.row(task).status === 'success')
      .map((task) => ({ task, from: server.row(task).seconds, to: sandbox.row(task).seconds })).sort((a, b) => (b.to - b.from) - (a.to - a.from))
    const [top, ...others] = both
    const averages = (rows) => [mean(rows, (row) => row.from), mean(rows, (row) => row.to)]
    const [[without, inside], [withoutOthers, insideOthers]] = [averages(both), averages(others)]
    return {
      numbers: {
        tasks: both.length, longer: both.filter((row) => row.to > row.from).length, added: Math.round(sum(both, (row) => row.to - row.from)), addedByOne: Math.round(top.to - top.from),
        // With their one digit, also where it is a zero: 76.0.
        without: without.toFixed(1), inside: inside.toFixed(1), withoutOthers: withoutOthers.toFixed(1), insideOthers: insideOthers.toFixed(1),
        topFrom: Math.round(top.from), topTo: Math.round(top.to),
      },
      data: { lines: both.map((row) => [at.get(row.task), tenth(row.from), tenth(row.to)]), average: [tenth(without), tenth(inside)] },
    }
  },

  'sandbox-left-over': async ({ run, tasks, causes, facts }) => {
    const ids = ['exp025', 'exp026', 'exp027']
    const runs = ids.map(run)
    const why = await Promise.all(ids.map(causes))
    const web = Object.keys((await facts('why-build-a-sandbox')).internet.value)
    const left = tasks().filter((task) => runs[1].recorded(task.id) !== 'success')
    must(web.every((task) => left.some((one) => one.id === task)), 'a task of the internet list did not fail in the sandbox')
    const GROUP = ['web', 'files', 'code']
    const rows = left.map((task) => ({
      id: task.id, task: task.index, group: web.includes(task.id) ? 'web' : task.given.length ? 'files' : 'code',
      cells: runs.map((one, place) => ({ state: one.recorded(task.id), score: one.score(task.id), cause: why[place](task.id) })),
    }))
    const won = (row) => row.cells.filter((cell) => cell.state === 'success').length
    // Within a group: whoever succeeded somewhere comes first, and errors come after scores.
    const errors = (row) => row.cells.filter((cell) => cell.state === 'error').length
    const inOrder = GROUP.map((code) => ({ code, rows: rows.filter((row) => row.group === code).sort((a, b) => won(b) - won(a) || errors(a) - errors(b) || a.task - b.task) }))
    const both = (group) => group.rows.filter((row) => won(row) === 0).length
    const [needed, given, code] = inOrder
    return {
      numbers: {
        tasks: rows.length, failedBoth: sum(inOrder, both), web: needed.rows.length, webBoth: both(needed), webRest: needed.rows.length - both(needed),
        files: given.rows.length, filesBoth: both(given), code: code.rows.length, codeBoth: both(code),
        may: '--05', july: '--07', mayRun: 'exp025', sandboxRun: 'exp026', laterRun: 'exp027', pass: PASS_MARK, index: 500, short: 15, long: 30,
      },
      data: { groups: inOrder.map((group) => ({ code: group.code, both: both(group), rows: group.rows.map(({ id, task, cells }) => ({ id, task, cells })) })) },
    }
  },
}
