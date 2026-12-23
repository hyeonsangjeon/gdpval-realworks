/** The charts of the note about the time limit: how long the tasks take, what a session gets through, and what is left. */
import { cumsum, mean, median, sum } from 'd3-array'
import { INDUSTRIES, PASS_MARK, must } from './sources.mjs'

const round = (value, digits = 1) => Number(value.toFixed(digits))
/** For a value that is still going to be compared with a round number: 290.04 minutes become 290.1 and not 290, or the drawing would count that task as done within 290. */
const roundUp = (value) => Number((Math.ceil(value * 10) / 10).toFixed(1))
/** How a task was recorded at the end of an experiment. */
const ENDS = ['success', 'failed', 'error']
const FACTS = '360-minute-experiment'

export const charts = {
  'runtime-one-pass-against-the-limit': async ({ order, run, table, note, facts }) => {
    const [ids, runtime, recorded] = [await order(), await note('runtime'), await facts(FACTS)]
    const { watchdog_minutes: stop, job_timeout_minutes: limit } = runtime.current_policy
    const passes = await Promise.all([['exp008', '--03'], ['exp010', '--03'], ['exp025', '--05'], ['exp026', '--07']].map(async ([id, month]) => {
      const [{ row }, one] = [await table(id), run(id)]
      must(one.date.slice(4, 7) === month.slice(1), `${id} ran in another month than ${month}`)
      const minutes = [...cumsum(ids, (task) => row(task).seconds / 60)]
      return { id, month, model: one.model, whole: Math.round(one.minutes), half: Math.round(minutes[ids.length / 2 - 1]), all: Math.round(minutes.at(-1)), done: minutes.filter((value) => value <= stop).length, minutes }
    }))
    const [first, second, may, july] = passes
    must(first.model === second.model && may.model === july.model, 'the models of a pair differ')
    // The five tasks of the film and video editors stand one after the other in the fixed order.
    const film = { from: 55, to: 60 }
    return {
      numbers: {
        tasks: ids.length, march: '--03', may: '--05', july: '--07', stop, limit, done: july.done,
        hours: Math.round(july.minutes.at(-1) / 60),
        least: first.all, more: second.all, inMay: may.all, inJuly: july.all,
        day: runtime.incident.started_at.slice(0, 10), stopped: recorded.first_pass_of_the_stopped_session.value, tried: recorded.first_session_of_july.tried,
        early: first.model, late: july.model, film: film.to - film.from, filmMinutes: Math.round(july.minutes[film.to - 1] - july.minutes[film.from - 1]), half: ids.length / 2,
      },
      data: {
        passes: passes.map((pass) => ({ ...pass, minutes: pass.minutes.map(roundUp) })), stop, limit,
        film: { minute: round((july.minutes[film.from - 1] + july.minutes[film.to - 1]) / 2), task: (film.from + film.to) / 2 },
      },
    }
  },

  'runtime-time-per-task-by-industry': async ({ tasks, table, note, facts }) => {
    const [{ row }, runtime, { longest_attempt_of_july: earlier }] = [await table('exp026'), await note('runtime'), await facts(FACTS)]
    const all = tasks().map(({ index, id, sector }) => ({ index, sector, ...row(id) }))
    const rows = Object.keys(INDUSTRIES).map((sector) => {
      const own = all.filter((task) => task.sector === sector)
      // With three digits, because the page still rounds them to whole seconds: 64.487 is 64, and 64.5 would be 65.
      return { sector, middle: round(median(own, (task) => task.seconds), 3), average: round(mean(own, (task) => task.seconds), 3), values: own.map((task) => [task.index, round(task.seconds, 3)]) }
    })
    const longest = all.reduce((most, task) => (task.seconds > most.seconds ? task : most))
    must(longest.sector === 'information' && rows.every((line) => line.average <= rows[0].average), 'the longest task or the longest average is not in Information')
    must(earlier.seconds > longest.seconds && earlier.seconds < runtime.current_policy.step_timeout_headroom_minutes * 60, 'no attempt of July was longer than those in the report, or one was longer than the time to spare')
    const others = all.filter((task) => task.sector === 'information' && task !== longest)
    const within = (minutes) => all.filter((task) => task.seconds <= minutes * 60).length
    return {
      numbers: {
        run: 'exp026', month: '--07', tasks: all.length, quick: within(3), quickMinutes: 3, slow: all.length - within(5), slowMinutes: 5,
        minutes: Math.floor(longest.seconds / 60), seconds: Math.round(longest.seconds % 60), spare: runtime.current_policy.step_timeout_headroom_minutes,
        earlier: Math.round(earlier.seconds / 60),
        average: Math.round(rows[0].average), without: Math.round(mean(others, (task) => task.seconds)), fewest: Math.min(...rows.map((line) => line.values.length)), most: Math.max(...rows.map((line) => line.values.length)),
      },
      // How each task was recorded in the end, by its place in the list: the place in ENDS.
      data: { rows, quick: 3 * 60, longest: longest.index, ended: all.map((task) => ENDS.indexOf(task.status)) },
    }
  },

  'runtime-first-pass-to-final-record': async ({ order, table, facts }) => {
    const [ids, { first_session_of_july: session }] = [await order(), await facts(FACTS)]
    /** What the first session's pass left of each task, and how it was recorded in the end. `reached`: how many tasks that pass got to. */
    const flowOf = async (id, reached) => {
      const { row } = await table(id)
      const ends = ids.map((task, place) => {
        const { rerun, status } = row(task)
        // A task without a rerun ended the way its first try did, and the program leaves no failed task without one.
        must(rerun || status === 'success', `${id}: ${task} failed and was never run again`)
        // A task the first session never got to has no mark: the next one ran it for the first time.
        const first = place >= reached ? 2 : rerun ? 1 : 0
        return [first, ENDS.indexOf(status)]
      })
      const links = [0, 1, 2].flatMap((from) => ENDS.map((_, to) => [from, to, ends.filter(([a, b]) => a === from && b === to).length])).filter(([, , count]) => count)
      return { links, from: (first) => sum(links.filter(([from]) => from === first), ([, , count]) => count), saved: (first) => sum(links.filter(([from, to]) => from === first && to === 0), ([, , count]) => count) }
    }
    const [may, july] = [await flowOf('exp025', ids.length), await flowOf('exp026', session.tried)]
    must(july.from(2) === ids.length - session.tried, 'the first session of July left another number of tasks')
    must(session.temporary_file_errors <= july.from(1), 'more tasks ended in the error of the temporary files than failed')
    return {
      numbers: {
        may: '--05', july: '--07', mayRun: 'exp025', julyRun: 'exp026', pass: PASS_MARK, mayAtOnce: may.from(0), mayFailed: may.from(1), maySaved: may.saved(1),
        julyAtOnce: july.from(0), julyFailed: july.from(1), julySaved: july.saved(1), waiting: july.from(2), waitingSaved: july.saved(2), files: session.temporary_file_errors,
      },
      data: { may: may.links, july: july.links },
    }
  },

  'runtime-same-tasks-failed-twice': async ({ tasks, run, causes }) => {
    const [march, may, july] = ['exp013', 'exp025', 'exp026'].map(run)
    must(march.model === july.model && may.model === july.model, 'the three experiments used different models')
    const failed = (one) => (task) => one.recorded(task.id) !== 'success'
    const [inMay, inJuly] = [may, july].map(failed)
    // 0 in both, 1 only in May, 2 only in July, 3 in neither: the order of the squares.
    const kinds = tasks().map((task) => (inMay(task) ? (inJuly(task) ? 0 : 1) : inJuly(task) ? 2 : 3))
    const count = (kind) => kinds.filter((one) => one === kind).length
    const both = tasks().filter((task) => kinds[task.index] === 0)
    // In March a low score was still recorded as a success, so that run is read by the rule of today.
    must(both.every((task) => march.byOneRule(task.id) !== 'success'), 'one of the tasks that failed twice passed in March')
    const [whyMay, whyJuly] = [await causes('exp025'), await causes('exp026')]
    const cut = both.filter((task) => whyMay(task.id) === 'code-cut' && whyJuly(task.id) === 'code-cut')
    must(cut.every((task) => task.occupation === 'software-developers'), 'the code of a task of another job was cut')
    const byChance = (tasks().filter(inMay).length * tasks().filter(inJuly).length) / tasks().length
    const recordOf = (one) => tasks().map((task) => one.score(task.id))
    return {
      numbers: {
        may: '--05', july: '--07', march: '--03', marchRun: 'exp013', pass: PASS_MARK, failed: tasks().filter(inJuly).length, both: both.length, onlyMay: count(1), onlyJuly: count(2), neither: count(3), tasks: kinds.length,
        few: Math.floor(byChance), more: Math.ceil(byChance), cut: cut.length,
      },
      // The model's own score of each task in the two experiments; null where it stopped with an error.
      data: { kinds, may: recordOf(may), july: recordOf(july) },
    }
  },

  'runtime-where-the-first-pass-stops': async ({ tasks, order, table, facts }) => {
    const { first_session_of_july: { tried: stop } } = await facts(FACTS)
    const places = new Map((await order()).map((id, place) => [id, place + 1]))
    const all = tasks().map((task) => ({ ...task, place: places.get(task.id) }))
    const inSector = (sector) => all.filter((task) => task.sector === sector)
    const missing = (sector, at) => inSector(sector).filter((task) => task.place > at).length
    const stops = Array.from({ length: all.length - 1 }, (_, index) => index + 1)
    const lower = stops.filter((at) => missing('information', at) / inSector('information').length < (all.length - at) / all.length)
    const { row } = await table('exp026')
    const averages = Object.keys(INDUSTRIES).map((sector) => mean(inSector(sector), (task) => row(task.id).seconds))
    must(averages.every((average, index) => index === 0 || average < averages[0]), 'the slowest industry is not Information')
    must(missing('information', stop) === 0, 'Information would be missing a task')
    return {
      numbers: {
        tasks: all.length, stop, left: all.length - stop, july: '--07', wholesale: inSector('wholesale').length, wholesaleMissing: missing('wholesale', stop),
        stops: stops.length, lower: lower.length,
      },
      // The place of each task in the running order, by its place in the list.
      data: { places: all.map((task) => task.place), stop },
    }
  },
}
