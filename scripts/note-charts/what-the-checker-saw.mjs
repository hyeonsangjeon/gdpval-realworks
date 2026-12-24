// The numbers of the charts of "The AI gave full marks. How much had it seen?".
// All of them come from data/notes/charts/what-the-checker-saw.yaml, which
// says of every column what it is, and whose recipe makes it again from the
// published grade files.
import { max, median, sum } from 'd3-array'
import { must } from './sources.mjs'

const NOTE = 'what-the-checker-saw'
const GRADES = ['gdpval-realworks', 'data/grades']
const KINDS = ['pdf', 'xlsx', 'docx', 'pptx']
const oneDigit = (value) => value.toFixed(1)
const key = ([task, item]) => `${task}/${item}`
/** The place of a task in the list of tasks, by which a drawing knows its name. */
const placeOf = (tasks) => { const places = new Map(tasks().map((task) => [task.id, task.index])); return (id) => { must(places.has(id), `${id} is no task`); return places.get(id) } }

/** The steps in which the chart of how sure it was counts, by their lower ends. 99 stands alone, because most answers are there. */
const SURE = [20, 30, 40, 50, 60, 70, 80, 90, 99]
const stepOf = (sure) => { must(sure >= SURE[0] && sure <= 99, `${sure}% has no step`); return SURE.findLastIndex((from) => sure >= from) }

/** The moment a still really shows: the last full picture at or before the time printed on it. */
const shownAt = (printed, every) => Number((Math.floor(printed / every) * every).toFixed(3))

export const charts = {
  'seen-travel-plan-checks': async ({ facts, recordsIn }) => {
    const { plan, pages } = await facts(NOTE)
    recordsIn(...GRADES)
    const of = (kind) => plan.filter(([, seen]) => seen === kind)
    const [words, both, picture] = ['words', 'both', 'picture'].map(of)
    const file = pages.filter(([task]) => task === 'f5d428fd')
    must(file.length === 1 && file[0][3] === both.length + picture.length, 'the pictures of the plan are not all of one file')
    /** The same question, asked twice: whether each day has a photo. */
    const daily = ['768250b0', '63ba568c'].map((item) => plan.find((row) => row[0] === item))
    must(daily[0][1] === 'words' && daily[1][1] === 'both' && daily.every((row) => row[2] === row[3]), 'the two items about the daily photo have changed')
    return {
      numbers: { items: plan.length, words: words.length, both: both.length, alone: picture.length, looked: both.length + picture.length, lost: plan.filter((row) => row[2] === 0).length },
      data: { groups: [words, both, picture].map((rows) => rows.map(([item, , points, possible]) => [item, points, possible])) },
    }
  },

  'seen-pages-of-every-file': async ({ facts, recordsIn, tasks }) => {
    const { pages, neverShown } = await facts(NOTE)
    recordsIn(...GRADES)
    const place = placeOf(tasks)
    return {
      numbers: { files: pages.length, pages: sum(pages, (row) => row[2]), single: pages.filter((row) => row[2] === 1).length, looks: sum(pages, (row) => row[3]), most: max(pages, (row) => row[2]), unseen: sum(Object.values(neverShown)) },
      // For each kind its files from short to long: the task, its pages, and the items for which its first page was looked at.
      data: { kinds: KINDS.map((kind) => pages.filter((row) => row[1] === kind).map(([task, , count, looks]) => [place(task), count, looks])) },
    }
  },

  'seen-first-look-and-mark': async ({ facts, recordsIn }) => {
    const { answers, saidNo, onPageOne, pictures } = await facts(NOTE)
    recordsIn(...GRADES)
    const [ANSWERS, MARKS] = [['yes', 'partly', 'no'], ['full', 'part', 'none']]
    const panel = (length) => answers.filter((row) => row[0] === length).map(([, answer, mark, count]) => [ANSWERS.indexOf(answer), MARKS.indexOf(mark), count])
    const [single, longer] = [panel('single'), panel('longer')]
    const no = (mark) => sum(longer.filter((row) => row[0] === 2 && (mark === undefined || row[1] === mark)), (row) => row[2])
    must(no() === saidNo.length && !single.some((row) => row[0] === 2), 'the answers and the list of them differ')
    const listed = new Set(saidNo.map(key))
    must(onPageOne.every((row) => listed.has(key(row))) && new Set(onPageOne.map(key)).size === onPageOne.length, 'an item sorted by reading is not on the list')
    return {
      numbers: { zero: 0, items: sum(answers, (row) => row[3]), single: sum(single, (row) => row[2]), longer: sum(longer, (row) => row[2]), no: no(), full: no(0), part: no(1), none: no(2), some: no(0) + no(1), pictures: pictures.length, pictureLooks: sum(pictures, (row) => row[1]), pictureNo: sum(pictures, (row) => row[2]) },
      data: { panels: [single, longer] },
    }
  },

  'seen-how-sure-it-was': async ({ facts, recordsIn, tasks }) => {
    const { saidNo, filmNo } = await facts(NOTE)
    recordsIn(...GRADES)
    const place = placeOf(tasks)
    const middle = (rows) => median(rows, (row) => row[2])
    return {
      numbers: { files: saidNo.length, films: filmNo.length, fileMiddle: middle(saidNo), filmMiddle: middle(filmNo), surest: saidNo.filter((row) => row[2] === 99).length },
      // The answers one after the other, files first: the task, how sure it was, and the step that falls in.
      data: { steps: SURE, answers: [...saidNo, ...filmNo].map(([task, , sure]) => [place(task), sure, stepOf(sure)]), files: saidNo.length },
    }
  },

  'seen-stills-of-a-film': async ({ facts, recordsIn }) => {
    const { films, ad, shot } = await facts(NOTE)
    recordsIn(...GRADES)
    const of = (task) => films.find((row) => row[0] === task)
    const [[, adSeconds, adPrinted], [, shotSeconds, shotPrinted]] = [of('c94452e4'), of('a941b6d8')]
    must(ad.screen[0][0] === 0 && ad.screen.at(-1)[1] === adSeconds && ad.screen.every(([from], index) => !index || from === ad.screen[index - 1][1]), 'the texts of the ad do not fill it')
    /** What can be read on the screen at a moment. Where one text ends and the next begins at that very moment, the next one is not to be seen yet: it fades in. */
    const readAt = (moment) => (moment === 0 ? ad.screen[0] : ad.screen.find(([from, to]) => from < moment && moment <= to))[2]
    const adStills = adPrinted.map((printed) => { const shown = shownAt(printed, ad.fullPictureEvery); return [printed, shown, readAt(shown), readAt(printed)] })
    const shotStills = shotPrinted.map((printed) => [printed, shownAt(printed, shot.fullPictureEvery)])
    must(shotStills.every(([, shown]) => shown === 0), 'the shot has a second full picture')
    return {
      numbers: { stills: adPrinted.length, wrong: adStills.filter(([, , still, screen]) => still !== screen).length, seconds: adSeconds, every: ad.fullPictureEvery, shotSeconds: oneDigit(shotSeconds), vanishes: oneDigit(shot.vanishes), films: films.length, others: films.length - 2, last: adStills.at(-1)[1], whole: 7 },
      data: { ad: { seconds: adSeconds, every: ad.fullPictureEvery, screen: ad.screen, stills: adStills }, shot: { seconds: shotSeconds, vanishes: shot.vanishes, stills: shotStills } },
    }
  },

  'seen-how-far-a-mark-could-move': async ({ facts, recordsIn, grade }) => {
    const { tasks: rows, saidNo, needsEyes, pageOneOnly, behindPictures } = await facts(NOTE)
    recordsIn(...GRADES)
    const published = grade('exp042')
    const no = new Map(saidNo.map((row) => [key(row), row]))
    /** Items that got points for something nobody had seen, with these points, and items that got 0 for something nobody had shown, with the points they could have had. */
    const given = needsEyes.map((row) => { const found = no.get(key(row)); must(found?.[3] > 0, `${key(row)} got no points`); return [row[0], -found[3]] })
    const refused = [...pageOneOnly.map((row) => { const found = no.get(key(row)); must(found && found[3] === 0 && found[4] > 0, `${key(row)} got points`); return [row[0], found[4]] }), ...behindPictures.map(([task, , possible]) => [task, possible])]
    must(new Set([...needsEyes, ...pageOneOnly, ...behindPictures].map(key)).size === given.length + refused.length, 'an item stands on two lists')
    const moved = (list) => rows.flatMap(([task, points, possible]) => {
      const own = list.filter((row) => row[0] === task)
      if (!own.length) return []
      const [now, other] = [points, points + sum(own, (row) => row[1])].map((value) => (100 * value) / possible)
      must(Math.abs(now - published.score(task)) < 0.006, `${task} has another grade on the dashboard`)
      return [{ task, now, other, items: own.length }]
    }).sort((a, b) => Math.abs(b.other - b.now) - Math.abs(a.other - a.now))
    const [falls, rises] = [moved(given), moved(refused)]
    const share = (list) => oneDigit(Math.abs(sum(list, (row) => row.other - row.now)) / rows.length)
    const round = (value) => Number(value.toFixed(1))
    return {
      numbers: {
        zero: 0, falls: falls.length, rises: rises.length, given: given.length, refused: refused.length, drawn: new Set([...falls, ...rises].map((row) => row.task)).size, twice: falls.filter((row) => rises.some((other) => other.task === row.task)).length,
        down: share(falls), most: oneDigit(falls[0].now - falls[0].other),
      },
      data: { falls: falls.map(({ task, now, other, items }) => [task, round(now), round(other), items]), rises: rises.map(({ task, now, other, items }) => [task, round(now), round(other), items]) },
    }
  },

  'seen-making-and-checking-time': async ({ facts, recordsIn, tasks }) => {
    const { tasks: rows, solvedAgain } = await facts(NOTE)
    recordsIn('gdpval-realworks', 'batch-runner/docs/run_records/sol220_readout_20261128')
    const place = placeOf(tasks)
    const [few, many] = [35, 59]
    const longer = (own) => own.filter((row) => row[5] > row[4]).length
    const [short, long] = [rows.filter((row) => row[3] <= few), rows.filter((row) => row[3] >= many)]
    const at = (task) => rows.findIndex((row) => row[0] === task)
    const [slowestCheck, slowestMaking] = [5, 4].map((column) => rows.findIndex((row) => row[column] === max(rows, (one) => one[column])))
    return {
      numbers: {
        tasks: rows.length, longer: longer(rows), making: oneDigit(median(rows, (row) => row[4]) / 60), checking: oneDigit(median(rows, (row) => row[5]) / 60),
        few, many, fewTasks: short.length, fewLonger: longer(short), manyTasks: long.length, manyLonger: longer(long), again: solvedAgain,
      },
      data: {
        // The task, minutes to make the files, minutes to grade them, and the items of its rubric.
        points: rows.map((row) => [place(row[0]), Number((row[4] / 60).toFixed(2)), Number((row[5] / 60).toFixed(2)), row[3]]),
        few, many, plan: at('f5d428fd'), slowestCheck, slowestMaking,
      },
    }
  },
}
