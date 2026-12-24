// Where the numbers of the note on thinking come from. Three sets of requests,
// one file for each request and one for each verdict, and one set of exam
// answers, one file for each model. The last block is a report of this
// repository that was replaced by a second run.
const [WHEN, TUNE, FIRST_EXP020] = ['when-reasoning-pays-off', 'tune-shrink-serve', 'gdpval-realworks@cbb9fd3d8d9e877eafb961da7b6a7c8f1c112be2']
const [SHORT, STEPS, TOOLS] = ['01-short-factual', '02-multi-step-reasoning', '03-tool-using-agent'].map((name) => `benchmarks/${name}`)
const NOVEMBER = 'reruns/01-short-factual-2026-11'
const PRICES = { may: 'pricing/azure-openai-payg-2026-05.yaml', november: `${NOVEMBER}/prices-2026-11-22.yaml` }
const REPORT = 'batch-runner/results/exp020_GPT52_reasoning_null/report/report.md'
const EXAMS = 'quantization/results/kormedmcqa_midm/managed'
const examFile = (model) => `${EXAMS}/eval_managed_${model}.json`

/** The models with hidden tokens on record in the exam. `exam-models` says that no other has any. */
const THINKERS = ['gpt-5.6-sol', 'gpt-6.1-sol', 'gpt-6-astra', 'gpt-6-luna']
const OLDER = 'gpt-5.4'
/** Where the reader can put the line in the last chart. */
const STOPS = [10, 20, 50, 100, 200, 300, 500, 1000]
/** From no thinking to the most. GPT-4o has no such setting and stands before them. */
const SETTINGS = ['gpt-4o', 'none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']
/** One of the 220 tasks is set aside before anything is counted. */
const NOT_USED = '0818571f'

export const reads = {
  [WHEN]: [...[SHORT, STEPS, TOOLS, NOVEMBER].map((folder) => `${folder}/runs`), `${SHORT}/judge_runs_real`, `${STEPS}/judge_runs`, `${TOOLS}/judge_runs`, `${NOVEMBER}/judge_runs`, `${SHORT}/SMOKE_REPORT.md`, ...['gpt-5.6-sol', 'gpt-6.2-sol', 'gpt-6.2-astra'].map((model) => `${NOVEMBER}/rejected_efforts_${model}.json`), ...Object.values(PRICES)],
  [TUNE]: [EXAMS],
  [FIRST_EXP020]: [REPORT],
}

export const byHand = {
  'steps.names': 'our short names for the twenty questions that take several steps',
  'short.names': 'our short names for the five short questions in which an answer lost a point',
  practice: 'numbers made up to try out the program, which stood in the public analysis, marked as such, until July 15: the average of hidden tokens at xhigh. The analysis was replaced, so it stands only in an older commit: ebd0bc82, benchmarks/01-short-factual/analysis.md, L70',
}

const sum = (own, of) => own.reduce((all, one) => all + of(one), 0)
const count = (own, holds) => own.filter(holds).length
const dayOf = (own) => [...new Set(own.map((one) => one.day))].sort()

/** Every request of a folder whose experiment has that name, with its verdict. The other files there are trials and made-up data. */
function requests(records, folder, experiment, verdictFolder = `${folder}/judge_runs`) {
  const verdicts = new Map(records.list(verdictFolder).filter((path) => path.endsWith('.json')).map(records.json).map((verdict) => [verdict.source_run_filename, verdict]))
  return records.list(`${folder}/runs`).filter((path) => path.endsWith('.json')).map((path) => ({ file: path.split('/').at(-1), run: records.json(path) })).filter(({ run }) => run.experiment_id.startsWith(experiment)).map(({ file, run }) => {
    const { score, rationale, judge_model: grader, timestamp_utc: judged } = verdicts.get(file)
    const { input_tokens: read, output_tokens: written, output_tokens_details: { reasoning_tokens: hidden } } = run.usage
    return {
      question: run.sample_id, model: run.model, setting: run.effort ?? run.model, attempt: run.repeat + 1, text: run.response_text, key: run.sample_metadata?.verifiable_answer,
      read, written, hidden, tenths: Math.round(run.latency_ms / 100), points: score, why: rationale, grader, day: run.timestamp_utc.slice(0, 10), judged: judged.slice(0, 10), calls: run.tool_calls ?? [],
    }
  }).sort((a, b) => a.model.localeCompare(b.model, 'en') || SETTINGS.indexOf(a.setting) - SETTINGS.indexOf(b.setting) || a.question.localeCompare(b.question, 'en') || a.attempt - b.attempt)
}

/** Sentences of an answer: a point between two digits ends none. */
const sentences = (text) => text.trim().replace(/(\d)\.(\d)/g, '$1$2').split(/[.!?]+(?:\s+|$)/).filter((part) => part.trim()).length
const bullets = (text) => text.trim().split('\n').map((line) => (/^[-*] /.test(line) ? line.slice(2).trim() : null))
const oneSentence = (text, ...parts) => sentences(text) === 1 && !text.trim().includes('\n') && parts.every((part) => part.test(text))
/** What dataset.json asks of an answer to each short question, as a test. The wording is free wherever the rule says so. */
const RULES = {
  sf_01: (text) => oneSentence(text, /Jane Doe/, /\b(?:2|two)\b/i),
  sf_02: (text) => oneSentence(text, /quarterly review/i, /2026-04-12|April 12(?:th)?,? 2026|12(?:th)? (?:of )?April,? 2026/i),
  sf_03: (text) => text === '2026-03-07',
  sf_04: (text) => /\$ ?14\.99|(?:USD ?14\.99|14\.99 ?USD)/.test(text),
  sf_05: (text) => oneSentence(text, /dashboard/i, /\bMay\b/, /Friday/),
  // Both facts: accounts of the last hour, and the deploy of Monday.
  sf_06: (text) => oneSentence(text, /Monday/, /deploy|release/i, /\b(?:last|past|previous|first|one|an|1) hour\b|\bhour (?:of|after)\b/i),
  sf_07: (text) => { const lines = bullets(text); return lines.length === 5 && [/product.*Widget A/i, /qty.*\b3\b/i, /warehouse.*WH-North/i, /color.*blue/i, /in.?stock.*true/i].every((field) => lines.some((line) => line && field.test(line))) },
  sf_08: (text) => bullets(text).join() === '4,2,6',
  sf_09: (text) => text.trim().toLowerCase() === 'positive',
  sf_10: (text) => text.trim().toLowerCase() === 'high',
  sf_11: (text) => text === 'Jane Doe',
  sf_12: (text) => bullets(text).join() === 'apple,banana,cherry,date',
  sf_13: (text) => text === 'forty-two',
  sf_14: (text) => /^(?:nineteen ninety[- ]nine|one thousand nine hundred (?:and )?ninety-nine)$/.test(text.trim()),
  sf_15: (text) => oneSentence(text, /\b42\b/, /\bsum\b|\btotal\b|equals|plus|\+/i),
  sf_16: (text) => oneSentence(text, /\b(?:5|five)\b/i),
  sf_17: (text) => oneSentence(text, /\b2,?500\b/, /\bmet(?:er|re)s\b|\bm\b/),
  sf_18: (text) => oneSentence(text, /\b180\b/, /\bmin(?:ute)?s?\b/),
  sf_19: (text) => oneSentence(text, /\bclear\b|\bsunny\b/i, /\b22\b/),
  sf_20: (text) => { try { const { first, ...rest } = JSON.parse(text); return first === 'alpha' && !Object.keys(rest).length } catch { return false } },
}
/** Why the grader took a point off, as it wrote down itself: the sum does not name a and b, or the answer is no single sentence. */
const reason = ({ why }) => (/\ba\b.{1,14}\bb\b/.test(why) ? 'a-and-b' : /(?:one|single|same) sentence|two sentences/.test(why) && !/in one sentence, but/.test(why) ? 'one-sentence' : 'other')

const settingsIn = (text) => ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'].filter((name) => new RegExp(`\\b${name}\\b`).test(text))

export function take({ [WHEN]: records, [TUNE]: exams, [FIRST_EXP020]: old }) {
  const steps = requests(records, STEPS, 'exp002_')
  const short = { may: requests(records, SHORT, 'exp001_', `${SHORT}/judge_runs_real`), november: requests(records, NOVEMBER, 'exp020_') }
  const tools = requests(records, TOOLS, 'exp003_')
  const asked = Object.entries(short).flatMap(([when, own]) => own.map((one) => ({ ...one, when })))
  const met = (one) => RULES[one.question](one.text)
  const groups = (own) => [...new Set(own.map((one) => `${one.model} ${one.setting}`))].map((name) => own.filter((one) => `${one.model} ${one.setting}` === name))
  const priceOf = (when) => { const { models, accessed_date: read } = records.yaml(PRICES[when]); return { read, ...Object.fromEntries(Object.entries(models).map(([model, price]) => [model, [price.input_per_1m_usd, price.output_per_1m_usd]])) } }

  // The same answer with and without thinking: how much longer is it, by the count of the service?
  const plain = new Map(steps.filter((one) => one.model === 'gpt-5.2' && one.hidden === 0 && one.written).map((one) => [`${one.question} ${one.text}`, one.written]))
  const twins = steps.filter((one) => one.hidden > 0 && plain.has(`${one.question} ${one.text}`))

  const exam = (model) => exams.json(examFile(model))
  const examModels = exams.list(EXAMS).flatMap((path) => path.match(/\/eval_managed_(.+)\.json$/)?.[1] ?? [])
  const older = new Map(exam(OLDER).items.map((item) => [item.id, item.correct === 1]))
  /** Of some questions: how many, how many this model has right, how many the older one has wrong, and how many of these this one has right. */
  const against = (own) => { const missed = own.filter((item) => !older.get(item.id)); return [own.length, count(own, (item) => item.correct === 1), missed.length, count(missed, (item) => item.correct === 1)] }

  // The rows of the report, without the one task, before anything is counted.
  const rows = old.text(REPORT).split('\n').filter((line) => /^\| \d+ \| `[0-9a-f]{8}…`/.test(line) && !line.includes(NOT_USED)).map((line) => line.split('|').map((cell) => cell.trim()))

  return {
    // The days the requests were made and the short answers graded (UTC).
    days: { steps: dayOf(steps), tools: dayOf(tools), short: { may: dayOf(short.may), november: dayOf(short.november) }, judged: { may: [...new Set(short.may.map((one) => one.judged))], november: [...new Set(short.november.map((one) => one.judged))] }, exam: [...new Set(THINKERS.map((model) => exam(model).measured_at_utc.slice(0, 10)))] },
    prices: { may: priceOf('may'), november: priceOf('november') },
    steps: {
      // question, setting, try, tokens read, tokens written, of these hidden, tenths of a second, 'right' or 'wrong' or 'refused' (not one token, in or out), points of the grader
      requests: steps.map((one) => [one.question, one.setting, one.attempt, one.read, one.written, one.hidden, one.tenths, one.read + one.written === 0 ? 'refused' : one.text === one.key ? 'right' : 'wrong', one.points]),
      // answers with hidden tokens whose very words an answer without them has too, and by how many tokens they are longer once the hidden ones are taken off
      'same-words': { answers: twins.length, longer: [...new Set(twins.map((one) => one.written - one.hidden - plain.get(`${one.question} ${one.text}`)))] },
      // what GPT-4o answered to the question with the wrong weekday
      'weekday-gpt-4o': steps.filter((one) => one.question === 'mr_08' && one.model === 'gpt-4o').map((one) => one.text),
    },
    short: {
      grader: [...new Set(asked.map((one) => one.grader))],
      // when, model, setting, requests, of these with a hidden token, hidden tokens in all, the most in one, tokens read, tokens written, points of the grader in all, answers that met the rule
      settings: Object.keys(short).flatMap((when) => groups(short[when]).map((own) => [when, own[0].model, own[0].setting, own.length, count(own, (one) => one.hidden > 0), sum(own, (one) => one.hidden), Math.max(...own.map((one) => one.hidden)), sum(own, (one) => one.read), sum(own, (one) => one.written), sum(own, (one) => one.points), count(own, met)])),
      // every answer with less than 2 points: question, when, model, setting, try, points, the grader's reason, whether it met the rule
      lost: asked.filter((one) => one.points < 2).sort((a, b) => a.question.localeCompare(b.question, 'en')).map((one) => [one.question, one.when, one.model, one.setting, one.attempt, one.points, reason(one), met(one)]),
      // the answers to the login problem that did not meet the rule: how many, how many say who had it, and how many that those accounts were made in the last hour
      login: ((own) => [own.length, count(own, (one) => /\bnew users\b/i.test(one.text)), count(own, (one) => /\bhour\b/i.test(one.text))])(asked.filter((one) => one.question === 'sf_06' && !met(one))),
      // how often the same words got 2 points, 1 and 0
      'same-words': Object.fromEntries([['the-sum', (one) => one.text === 'The sum is 42.'], ['the-integer-sum', (one) => one.text === 'The integer sum is 42.'], ['weather', (one) => one.question === 'sf_19'], ['clear-and-dry', (one) => one.question === 'sf_19' && /clear and dry/i.test(one.text)]].map(([name, same]) => { const own = asked.filter(same); return [name, [2, 1, 0].map((points) => count(own, (one) => one.points === points))] })),
      // hidden tokens of the 15 answers of GPT-5.2 to the sum of 17 and 25
      sum: short.may.filter((one) => one.question === 'sf_15' && one.model === 'gpt-5.2').map((one) => one.hidden),
      // hidden tokens at max for writing "jane DOE" as "Jane Doe"
      name: Object.fromEntries(['gpt-6.2-sol', 'gpt-6.2-astra'].map((model) => [model, short.november.filter((one) => one.question === 'sf_11' && one.model === model && one.setting === 'max').map((one) => one.hidden)])),
    },
    // the settings a model takes, by its own words when it refused another one
    takes: {
      'gpt-5.2': settingsIn(records.text(`${SHORT}/SMOKE_REPORT.md`).match(/the supported set is `\{([^}]*)\}`/)[1]),
      ...Object.fromEntries(['gpt-5.6-sol', 'gpt-6.2-sol', 'gpt-6.2-astra'].map((model) => [model, settingsIn(records.json(`${NOVEMBER}/rejected_efforts_${model}.json`).rows[0].error.match(/Supported values are: ([^.]*)\./)[1])])),
    },
    tools: {
      // setting, requests, right by the grader, tokens read, tokens written
      settings: groups(tools).map((own) => [own[0].setting, own.length, count(own, (one) => one.points === 2), sum(own, (one) => one.read), sum(own, (one) => one.written)]),
      // the question that low got right once more: setting, try, hidden tokens, whether the second search had the words the test search knows, whether the answer was right
      headcount: tools.filter((one) => one.question === 'tu_18').map((one) => [one.setting, one.attempt, one.hidden, one.calls.filter((call) => call.tool_name === 'web_search')[1]?.tool_args.query === 'employees at Helio Robotics', one.text.trim() === one.key]),
    },
    // the first run of exp020, replaced on April 6: its tasks without the one, and those the model itself gave 5 points or more
    'first-exp020': { day: old.text(REPORT).match(/\*\*Date\*\* \| (\S+)/)[1], tasks: rows.length, passed: count(rows, (cells) => Number(cells[8].split('/')[0]) >= 5) },
    // models that took the exam, and those with a hidden token on record
    'exam-models': { asked: examModels.length, 'with-hidden-tokens': examModels.filter((model) => exam(model).items.some((item) => item.usage?.reasoning > 0)) },
    exam: {
      stops: STOPS,
      ...Object.fromEntries(THINKERS.map((model) => {
        const { items, tokens, prices_usd_per_1m: { input, output } } = exam(model)
        const answered = items.filter((item) => item.error === null)
        const hidden = (item) => item.usage.reasoning
        const wrong = answered.filter((item) => item.correct !== 1)
        return [model, {
          answered: answered.length, refused: items.length - answered.length, prices: [input, output], tokens: [tokens.prompt_total, tokens.completion_total, sum(items, hidden)],
          'cut-off': count(answered, (item) => item.finish_reason === 'length'),
          // answers with at least so many hidden tokens, for each of the stops
          from: STOPS.map((stop) => count(answered, (item) => hidden(item) >= stop)),
          // for the questions it answered at once, and for those it thought about
          'at-once': against(answered.filter((item) => hidden(item) === 0)), thought: against(answered.filter((item) => hidden(item) > 0)),
          // hidden tokens of each wrong answer
          wrong: wrong.map(hidden).sort((a, b) => a - b),
        }]
      })),
    },
  }
}
