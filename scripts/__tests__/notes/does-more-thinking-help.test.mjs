// The numbers in the text of the note on thinking, counted again, and what the
// text has to say beside them so that a reader does not take away too much.
//
// The numbers come from the note's data file, which holds what the records of
// two other repositories say, and from records of this one: the reports of
// spring, the plan that was written before them, the commits of the fault and a
// trial with one task. All of these are read at the commit the note links to,
// so that a later change to a report cannot stop the site.
// Where the text gives two numbers of one kind, both languages are searched for
// the words around them, so that they cannot change places.
import assert from 'node:assert/strict'
import test from 'node:test'
import YAML from 'yaml'

import { gitShow } from '../note-charts-set.mjs'
import { loadNotes, readRepoFile } from '../note-text.mjs'

const AT = '9eeee47483a48dc054187f43ba8837211ca06793'
const [{ wholeNote, noteText }, { days, prices, steps, short, tools, exam, practice, 'exam-models': examModels, 'first-exp020': first }] = await Promise.all([loadNotes(), readRepoFile('data/notes/charts/does-more-thinking-help.yaml').then(YAML.parse)])
const notes = { ko: wholeNote('effort', 'ko'), en: wholeNote('effort', 'en') }
/** A section with its points and its box as one text, counted from 1 like the page does. */
const section = (language, number) => { const { paragraphs, points = [], callout = '' } = notes[language].sections[number - 1]; return [...paragraphs, ...points, callout].join('\n') }
/** A file of this repository as the note's links show it. */
const then = (path) => gitShow(AT, path)
const says = (number, korean, english) => { assert.match(section('ko', number), korean); assert.match(section('en', number), english) }

const add = (own, of) => own.reduce((sum, one) => sum + of(one), 0)
const mean = (own, of) => add(own, of) / own.length
/** Dollars for a thousand requests like this one. */
const dollars = (read, written, [input, output]) => (read * input + written * output) / 1000
const requests = steps.requests.map(([question, setting, attempt, read, written, hidden, tenths, end, points]) => ({ question, setting, attempt, hidden, tenths, end, points, dollars: dollars(read, written, setting === 'gpt-4o' ? prices.may['gpt-4o'] : prices.may['gpt-5.2']) }))
const at = (setting, own = requests) => own.filter((one) => one.setting === setting)
const middle = (values) => { const own = [...values].sort((a, b) => a - b); return (own[own.length / 2 - 1] + own[own.length / 2]) / 2 }
/** How much more each request at xhigh cost than the same question at none. */
const times = (own) => { const none = new Map(at('none', own).map((one) => [one.question, one.dollars])); return at('xhigh', own).map((one) => one.dollars / none.get(one.question)).sort((a, b) => b - a) }
const WEEKDAY = 'mr_08'
const withoutIt = requests.filter((one) => one.question !== WEEKDAY)

test('2,100 requests, asked in May and November, and none of the amounts is a bill', () => {
  const asked = requests.length + add(short.settings, (row) => row[3]) + add(tools.settings, (row) => row[1])
  assert.equal(asked, 2100)
  assert.deepEqual([days.steps, days.tools, days.short, days.exam], [['2026-05-21'], ['2026-05-24'], { may: ['2026-05-20'], november: ['2026-11-22'] }, ['2026-11-12']])
  for (const [language, words] of [['ko', [/2026년 5월/, /11월에는/, /청구서에 나온 금액이 아닙니다/]], ['en', [/In May 2026/, /In November/, /None of it comes from a bill/]]]) {
    const { dek, background: { paragraphs } } = notes[language]
    assert.match(dek, /2,100/)
    for (const word of [/2,100/, ...words]) assert.match(paragraphs.join('\n'), word)
  }
  // The words a reader needs are explained before the first section.
  assert.match(notes.ko.background.paragraphs.join('\n'), /토큰은 AI 서비스가[\s\S]*숨은 토큰은 모델이 답하기 전에/)
  assert.match(notes.en.background.paragraphs.join('\n'), /A token is the unit[\s\S]*Hidden tokens are the ones a model spends/)
})

test('section 1: the balloon, the two misses, and how little five questions prove', () => {
  const balloon = requests.filter((one) => one.question === 'mr_11' && one.setting !== 'gpt-4o')
  assert.ok(balloon.length === 15 && balloon.every((one) => one.end === 'right'))
  const [none, xhigh] = ['none', 'xhigh'].map((setting) => at(setting, balloon))
  assert.deepEqual([none, xhigh].map((own) => own.map((one) => one.hidden).sort((a, b) => a - b)), [[0, 0, 0], [91, 116, 212]])
  assert.deepEqual([none, xhigh].map((own) => [(mean(own, (one) => one.tenths) / 10).toFixed(1), mean(own, (one) => one.dollars).toFixed(2)]), [['1.3', '0.57'], ['4.6', '2.56']])
  says(1, /none에서는[^.]*1\.3초[\s\S]*xhigh에서는[^.]*91개에서 212개[^.]*4\.6초[\s\S]*0\.57달러와 2\.56달러/, /At "none,"[^.]*1\.3 seconds[\s\S]*At "xhigh,"[^.]*91 and 212[^.]*4\.6 seconds[\s\S]*\$0\.57 against \$2\.56/)
  // The first lines of the page tell of this question: the same right answer both times, for more than four times the price.
  const [plain, long] = [none, xhigh].map((own) => mean(own, (one) => one.dollars))
  assert.ok(long / plain > 4 && long / plain < 5)
  assert.match(notes.ko.dek, /^AI에게 짧은 수수께끼를[\s\S]*답은 똑같이 맞았습니다[^.]*\.[^.]*네 배 넘게 비쌌습니다/)
  assert.match(notes.en.dek, /^We gave an AI a short riddle[\s\S]*the same answer, for more than four times the price/)

  const missed = requests.filter((one) => one.setting !== 'gpt-4o' && one.end !== 'right')
  assert.deepEqual(missed.map((one) => [one.setting, one.end, one.hidden]).sort(), [['low', 'refused', 0], ['low', 'wrong', 0]])
  says(1, /low에서 나온 두 번뿐/, /Over all five settings it missed only two requests, both at "low,"/)
  const older = at('gpt-4o').filter((one) => one.end === 'wrong')
  const questions = [...new Set(older.map((one) => one.question))]
  assert.deepEqual([older.length, questions.length, questions.includes(WEEKDAY)], [15, 5, true])
  // Heads or tails for each question that only one of the two missed: 4 to 0, either way round.
  assert.equal(2 * 0.5 ** (questions.length - 1), 1 / 8)
  // A model that gets one question in seven wrong, asked twenty.
  assert.equal(Math.round(1 / (6 / 7) ** 20 / 10) * 10, 20)
  says(1, /15번 틀렸는데[\s\S]*다섯 개를 세 번씩[\s\S]*4개이고[^.]*8번에 1번[\s\S]*일곱 개에 하나꼴[^.]*20번에 1번/, /wrong 15 times out of 60[\s\S]*five questions[\s\S]*4 questions[^.]*1 time in 8[\s\S]*one in seven[^.]*1 time in 20/)
})

test('section 2: 3.5 times is an average, and it falls to 3.2 without our own mistake', () => {
  const averages = ['none', 'xhigh'].map((setting) => mean(at(setting), (one) => one.dollars))
  const middles = ['none', 'xhigh'].map((setting) => middle(at(setting).map((one) => one.dollars)))
  assert.deepEqual([...averages, ...middles].map((value) => value.toFixed(2)), ['0.62', '2.18', '0.61', '1.58'])
  assert.deepEqual([averages, middles].map(([none, xhigh]) => (xhigh / none).toFixed(1)), ['3.5', '2.6'])
  assert.deepEqual([times(requests).filter((one) => one > 5).length, Math.round(times(requests)[0])], [10, 13])
  says(2, /0\.62달러\(none\)와 2\.18달러\(xhigh\)로, 3\.5배[\s\S]*싼 순서로 세우면 한가운데[^.]*0\.61달러와 1\.58달러로, 2\.6배[\s\S]*60번 가운데 10번은[^.]*5배 넘게[^.]*13배/, /\$0\.62 on average at "none" and \$2\.18 at "xhigh," which is 3\.5 times[\s\S]*requests up by price[^.]*in the middle cost \$0\.61 and \$1\.58, or 2\.6 times[\s\S]*10 of the 60[^.]*5 times[^.]*13 times/)

  // The question with the wrong weekday: Sunday that day, and Monday a year later.
  assert.deepEqual(['2026-03-15', '2027-03-15'].map((day) => new Date(`${day}T00:00:00Z`).getUTCDay()), [0, 1])
  const weekday = requests.filter((one) => one.question === WEEKDAY && one.setting !== 'gpt-4o')
  assert.ok(weekday.length === 15 && weekday.every((one) => one.end === 'right'))
  assert.equal(Math.max(...requests.map((one) => one.hidden)), Math.max(...weekday.map((one) => one.hidden)))
  assert.equal(Math.max(...weekday.map((one) => one.hidden)), 530)
  assert.deepEqual([(mean(at('xhigh', withoutIt), (one) => one.dollars) / mean(at('none', withoutIt), (one) => one.dollars)).toFixed(1), Math.round(times(withoutIt)[0])], ['3.2', 9])
  // GPT-4o gave the day of the real calendar once, and the key counted it as wrong.
  assert.deepEqual([...steps['weekday-gpt-4o']].sort(), ['Monday', 'Sunday', 'Sunday'])
  assert.deepEqual(at('gpt-4o').filter((one) => one.question === WEEKDAY).map((one) => one.end), ['wrong', 'wrong', 'wrong'])
  says(2, /일요일입니다[\s\S]*목요일을 적었지만[^.]*월요일이 맞습니다\. GPT-4o는 한 번 월요일[^.]*오답[\s\S]*530개[\s\S]*기록에 없습니다[\s\S]*3\.2배[^.]*9배/, /in fact a Sunday[\s\S]*Thursday[^.]*Monday\. GPT-4o said Monday once and was marked wrong[\s\S]*530 hidden tokens[\s\S]*not on record[\s\S]*3\.2 times as much on average and 9 times/)

  assert.deepEqual(['none', 'xhigh'].map((setting) => (mean(at(setting), (one) => one.tenths) / 10).toFixed(1)), ['1.6', '3.3'])
  // Hidden tokens charged a second time, at the price of the ones written.
  assert.equal((averages[1] + (mean(at('xhigh'), (one) => one.hidden) * prices.may['gpt-5.2'][1]) / 1000).toFixed(2), '3.71')
  says(2, /1\.6초\(none\)와 3\.3초\(xhigh\)[\s\S]*2\.18달러가 아닌 3\.71달러/, /1\.6 seconds on average \("none"\) to 3\.3 \("xhigh"\)[\s\S]*\$3\.71 for "xhigh" instead of \$2\.18/)
})

test('section 3: one setting, 59 times or once, and a token that costs four times as much', () => {
  assert.equal(at('xhigh').filter((one) => one.hidden > 0).length, 59)
  const row = (when, model, setting) => short.settings.find((one) => one[0] === when && one[1] === model && one[2] === setting)
  assert.deepEqual([row('may', 'gpt-5.2', 'xhigh')[4], row('november', 'gpt-6.2-sol', 'max')[4], row('november', 'gpt-6.2-astra', 'max')[4], row('november', 'gpt-6.2-sol', 'low')[5], row('november', 'gpt-6.2-astra', 'low')[5]], [1, 60, 60, 0, 0])
  assert.equal(Math.max(...Object.values(short.name).flat()), 317)
  // "Up to high they hardly thought": at most 3 of 60 requests.
  assert.ok(short.settings.filter((one) => ['none', 'low', 'medium', 'high'].includes(one[2])).every((one) => one[4] <= 3))
  says(3, /여러 단계로 푸는 질문에는 60번 중 59번[^.]*짧은 질문에는 60번 중 1번[\s\S]*317개/, /59 of 60 requests when a question took several steps, but on only 1 of 60[\s\S]*317 hidden tokens/)
  const cost = (model, setting) => { const own = row('november', model, setting); return dollars(own[7], own[8], prices.november[model]) }
  assert.equal(Math.round(cost('gpt-6.2-astra', 'low') / cost('gpt-6.2-sol', 'low')), 4)
  for (const model of ['gpt-6.2-astra', 'gpt-6.2-sol']) assert.ok(cost(model, 'max') / cost(model, 'low') > 2.1 && cost(model, 'max') / cost(model, 'low') < 2.4, model)
  assert.equal(prices.november['gpt-6.2-astra'][0] / prices.november['gpt-6.2-sol'][0], 4)
  // "On short questions the price goes by the model more than by the setting": GPT-5.2 and GPT-5.6 Sol stay within a twentieth at all of theirs.
  for (const [when, model] of [['may', 'gpt-5.2'], ['november', 'gpt-5.6-sol']]) {
    const own = short.settings.filter((one) => one[0] === when && one[1] === model).map((one) => dollars(one[7], one[8], prices[when][model]))
    assert.ok(Math.max(...own) / Math.min(...own) < 1.05, model)
  }
  says(3, /두 배 남짓[\s\S]*GPT-6\.2 Astra의 답은 GPT-6\.2 Sol의 4배/, /a little more than doubles[\s\S]*GPT-6\.2 Astra cost 4 times as much as one from GPT-6\.2 Sol/)
})

test('section 4: 81 of 87 lost points were the fault of the grader, which was right 360 times elsewhere', async () => {
  assert.deepEqual([add(short.settings, (row) => row[3]), short.lost.length, short.lost.filter((row) => row[7]).length], [1380, 87, 81])
  const averages = short.settings.map((row) => row[9] / row[3])
  assert.deepEqual([Math.min(...averages).toFixed(2), Math.max(...averages).toFixed(2)], ['1.90', '1.97'])
  assert.deepEqual([short.grader, short['same-words']['the-sum']], [['gpt-4o'], [33, 12, 0]])
  // Marked down for not naming a and b, and counted as right: 26 answers to one question, and no other.
  assert.deepEqual([...new Set(short.lost.filter((row) => row[6] === 'a-and-b').map((row) => row[0]))], ['sf_15'])
  assert.equal(short.lost.filter((row) => row[6] === 'a-and-b' && row[7]).length, 26)
  says(4, /GPT-4o가 자기 답까지[\s\S]*1,380개[^.]*1\.90점에서 1\.97점[\s\S]*87개[\s\S]*81개는 기준에 맞았습니다[\s\S]*33번은 2점을 받았고, 12번은[^.]*1점[\s\S]*26개를[^.]*맞은 것으로/, /GPT-4o, its own among them[\s\S]*1,380 answers fell between 1\.90 and 1\.97[\s\S]*87 answers[\s\S]*81 answers met the rule[\s\S]*2 points 33 times, and 12 times it got 1 point[\s\S]*26 answers[^.]*as right/)
  // The program the note links to is there, and holds the rules. What it found for the models with the setting carries the summary, so it is cited there.
  const thinkers = short.settings.filter((row) => row[1] !== 'gpt-4o')
  assert.deepEqual([add(thinkers, (row) => row[3]), add(thinkers, (row) => row[10])], [1260, 1260])
  for (const language of ['ko', 'en']) assert.match(notes[language].evidence.find((source) => source.id === 'our-check').detail, /1,380[\s\S]*1,260/)
  assert.ok(notes.ko.thesisCitations.includes('our-check'))
  const { href } = notes.ko.evidence.find((source) => source.id === 'our-check')
  assert.match(await readRepoFile(href.split('/blob/main/')[1]), /^const RULES = \{$/m)
  // Who did the reading stands once, where the counting is explained.
  says(4, /AI 도우미가 하나씩 두 번 읽었으며, 사람이 읽지는 않았습니다/, /AI assistants, which read each of them twice\. No person did this reading/)
  // "Over-thinks 1 + 1": the sums were right, and none of them had a hidden token.
  assert.deepEqual(short.sum, Array(15).fill(0))
  assert.ok(short.lost.filter((row) => row[0] === 'sf_15').every((row) => row[7]))
  assert.equal(requests.filter((one) => one.points === (one.end === 'right' ? 2 : 0)).length, 360)
  says(4, /6개는 모두 GPT-4o의 답[\s\S]*쓸모없다는 말은 아닙니다[\s\S]*360번 모두/, /6 answers[^.]*all from GPT-4o[\s\S]*does not make the grader useless[\s\S]*all 360 times/)
})

test('section 5: one more right answer that no thinking won, and four runs that got the same request', async () => {
  const [none, low] = ['none', 'low'].map((setting) => tools.settings.find((row) => row[0] === setting))
  assert.deepEqual([none[2], low[2]], [59, 60])
  assert.deepEqual([none, low].map(([, asked, right, read, written]) => { assert.equal(asked, 60); return (dollars(read, written, prices.may['gpt-5.2']) / right).toFixed(2) }), ['2.81', '2.84'])
  assert.ok(tools.headcount.filter((row) => row[0] === 'low').every((row) => row[2] === 0 && row[4]))
  assert.ok(tools.headcount.every((row) => row[3] === row[4]), 'the words of the search and the answer do not go together')
  says(5, /low는 60번 모두, none은 59번[\s\S]*세 번 모두 숨은 토큰이 0개[\s\S]*none이 2\.81달러, low가 2\.84달러/, /At "low" the model passed all 60 requests, and at "none" 59[\s\S]*got right all three times[^.]*\.[^.]*used 0 hidden tokens[\s\S]*\$2\.81 at "none" and \$2\.84 at "low\."/)

  /** Tasks with an own score of 5 or more, without the one task this note does not use. */
  const passed = (report) => report.split('\n').filter((line) => /^\| \d+ \| `[0-9a-f]{8}…`/.test(line) && !line.includes('0818571f')).filter((line) => /\| (?:[5-9]|10)\/10 \|/.test(line)).length
  const reports = ['exp017_GPT52_reasoning_high', 'exp018_GPT52_reasoning_medium', 'exp019_GPT52_reasoning_low', 'exp020_GPT52_reasoning_null'].map((name) => then(`batch-runner/results/${name}/report/report.md`))
  assert.deepEqual(reports.map(passed), [165, 166, 161, 155])
  // "In March and April": the first three in March, the fourth on April 6.
  assert.deepEqual(reports.map((report) => report.match(/\*\*Date\*\* \| (\S+)/)[1].slice(0, 7)), ['2026-03', '2026-03', '2026-03', '2026-04'])
  assert.deepEqual([reports[3].match(/\*\*Date\*\* \| (\S+)/)[1], first.day, first.passed, first.passed - passed(reports[3])], ['2026-04-06', '2026-03-31', 164, 9])
  says(5, /세기 전에 빼 두었습니다[\s\S]*high 165개, medium 166개, low 161개, 적지 않은 실험 155개[\s\S]*3월 31일과 4월 6일[^.]*164개[\s\S]*우리가 바꾼 것이 없는데도 9개/, /165 tasks at "high," 166 at "medium," 161 at "low," and 155 with no setting[\s\S]*March 31 and April 6[\s\S]*164[\s\S]*We had changed nothing[^.]*by 9/)
  // The prediction, as it stood on the day of the first run, and the commit that fixed the fault.
  // It was written for another model: six hours later 2177934d gave the four experiments GPT-5.2-chat, and the plan still names GPT-5.4-Pro.
  const plan = 'docs/experiments/EXP017-020_SPECIFICATION.md'
  for (const text of [gitShow('0164ce8007a648d185209c0727ebeaa670a079b9', plan), then(plan)]) {
    assert.match(text, /\*\*Prediction\*\*: `high` > `medium` > `low` > `null`/)
    assert.match(text, /\*\*exp017\*\* \| gpt-5\.4-pro \| `high`/)
    assert.doesNotMatch(text, /exp01[789]\*\* \| gpt-5\.2/)
  }
  assert.match(gitShow('2177934df8dad742bc0c60d1b3bd2876d739cc06', 'batch-runner/experiments/exp017_GPT52_reasoning_high.yaml'), /deployment: "gpt-5\.2-chat"/)
  says(5, /GPT-5\.4-Pro를 두고 적었습니다/, /written the prediction for[^.]*GPT-5\.4-Pro/)
  const [before, after] = ['d0bab81e2ae08907bd7b6760572d9402264e57e0', '4306fa55d5df32314c449e89243638c24e1d686a'].map((commit) => gitShow(commit, 'batch-runner/step1_prepare_tasks.py').includes('"reasoning_effort"'))
  assert.deepEqual([before, after], [false, true])
  says(5, /7월 14일에 고쳤지만[\s\S]*우리 기록에 답이 없습니다/, /fixed the fault on July 14[\s\S]*our records have no answer/)
  // "Since then no two experiments that differ in the setting alone": no model was run at two settings, as of the commit the note reads.
  const folder = 'batch-runner/experiments'
  const later = gitShow(AT, `${folder}/`).split('\n').filter((name) => /^exp0(?:2[7-9]|[3-9]\d)\w*\.yaml$/.test(name)).map((name) => YAML.parse(gitShow(AT, `${folder}/${name}`)))
  assert.ok(later.length > 20)
  const efforts = new Map()
  for (const settings of later) {
    const { deployment, reasoning_effort: own } = settings.condition_a.model
    const inner = JSON.stringify(settings).match(/"reasoning_effort":"(\w+)"/)?.[1]
    efforts.set(deployment, new Set([...(efforts.get(deployment) ?? []), own ?? inner ?? 'default']))
  }
  assert.ok([...efforts.values()].every((own) => own.size === 1), JSON.stringify([...efforts].map(([model, own]) => [model, [...own]])))
})

test('section 6: what long thinking marks, what it cost, and that its part in the right answers is not known', () => {
  const sol = exam['gpt-5.6-sol']
  assert.deepEqual([sol.answered, sol.from[exam.stops.indexOf(100)], sol.wrong.length, sol.wrong.filter((hidden) => hidden >= 100).length, sol.refused], [3001, 269, 68, 43, 8])
  says(6, /3,009개[\s\S]*3,001개 가운데[^.]*269개이고, 틀린 답 68개 중 43개[\s\S]*8문항은 뺐는데[^.]*틀린 것으로 셉니다/, /3,009 past questions[\s\S]*3,001 questions[^.]*269 of them[\s\S]*68 wrong answers, 43[\s\S]*left out 8 questions[^.]*counts such questions as wrong/)
  const shareOf = (model) => { const { prices: [input, output], tokens: [read, written, hidden] } = exam[model]; return Math.round((100 * hidden * output) / (read * input + written * output)) }
  const shares = Object.keys(exam).filter((name) => name !== 'stops').map(shareOf).sort((a, b) => a - b)
  assert.deepEqual([shares.length, shares[0], shares.at(-1)], [4, 24, 69])
  assert.deepEqual([shareOf('gpt-6-astra'), shareOf('gpt-6-luna')], [24, 69])
  says(6, /GPT-6 Astra의 24%에서 GPT-6 Luna의 69%까지/, /between 24% \(GPT-6 Astra\) and 69% \(GPT-6 Luna\)/)
  // Eleven models took the exam. Four have a hidden token on record, and GPT-5.4 is not one of them.
  assert.deepEqual([examModels.asked, [...examModels['with-hidden-tokens']].sort()], [11, Object.keys(exam).filter((name) => name !== 'stops').sort()])
  says(6, /숨은 토큰이 기록된 모델은 넷/, /Four of the models have hidden tokens on record/)
  // Beside GPT-5.4: how many of the questions that GPT-5.4 had wrong Sol got right, where it thought and where it answered at once.
  const [[, , missed, won], [, , missedThen, wonThen]] = [sol['at-once'], sol.thought]
  assert.deepEqual([missedThen, wonThen, missed, won], [198, 157, 34, 23])
  says(6, /생각하고 답한 198개 가운데 157개[^.]*바로 답한 34개 가운데서도 23개[\s\S]*이 기록으로는 알 수 없습니다/, /stopped to think, it got 157 of 198 right; where it answered at once, it still got 23 of 34[\s\S]*These records cannot say/)
  // Six questions one way and none the other: less than 1 in 20 by luck. Five are not. Six is the least it takes, not a rule against a single new mistake.
  assert.ok(2 * 0.5 ** 6 < 0.05 && 2 * 0.5 ** 5 > 0.05)
  says(6, /새로 틀린 것이 하나도 없어도 새로 맞힌 것이 6개는/, /Even if none turn wrong, it takes about 6 that turn right/)
})

test('the answer keeps its limits, and the five corrections rest on the records', () => {
  for (const language of ['ko', 'en']) assert.equal(noteText[language].entries.find((entry) => entry.slug === 'does-more-thinking-help').period, notes[language].period)
  assert.match(notes.ko.thesis, /도구가 필요 없는 작은 질문 40개를[\s\S]*평균 3\.5배[\s\S]*이 기록으로 알 수 없습니다/)
  assert.match(notes.en.thesis, /all 40 of the small questions that need no tools[\s\S]*3\.5 times as much on average[\s\S]*cannot show which kinds of work/)
  says(6, /돈값을 하지 못했습니다\. 하지만[\s\S]*거의 다 맞혔으니, 더 어려운 일에서[^.]*보여 주지 못합니다[\s\S]*아주 작은 시험뿐입니다/, /not worth paying more\. But[\s\S]*nearly all of them right, so they cannot show whether thinking helps with harder work[\s\S]*only tiny trials of this kind/)
  // The trial with one task: seconds and hidden tokens by setting, and at high no answer in the 480 seconds our program waited.
  const record = 'tasks/0702_thursday/sandbox_post_hardening_docker_verification_pr57.md'
  const trial = then(record).split('\n').slice(113, 118)
  const row = (setting) => trial.find((line) => line.startsWith(`| \`${setting}\` |`))
  assert.match(row('low'), /\| 2,758 \|.*\| 106 s \|$/)
  assert.match(row('medium'), /\| 22,790 \|.*\| 347 s \|$/)
  assert.match(row('high'), /exceeded 480 s client timeout.*\| >480 s \|$/)
  assert.ok(106 < 2 * 60 && 480 === 8 * 60)
  // It was written down before the commit that fixed the fault. That the setting arrived all the same shows in the hidden tokens above: GPT-5.4 used none in the exam, where no setting was sent.
  assert.equal(gitShow('4306fa55d5df32314c449e89243638c24e1d686a^', record), then(record))
  assert.ok(!examModels['with-hidden-tokens'].includes('gpt-5.4'))
  says(6, /설정을 제대로 넘겨[^.]*GPT-5\.4는 low에서 2분 안에 답했고, high에서는 8분이 지나도 답을 내지 못했습니다/, /with the setting properly passed on, GPT-5\.4[^.]*in under 2 minutes at "low" and had not answered after 8 minutes at "high\."/)
  for (const language of ['ko', 'en']) assert.match(notes[language].evidence.find((source) => source.id === 'one-task-trial').detail, /2,758[\s\S]*22,790[\s\S]*480[\s\S]*(?:오류를 고치기 전이지만|before the fault was fixed)/)
  assert.deepEqual(steps['same-words'], { answers: 159, longer: [2] })
  assert.equal(requests.filter((one) => one.hidden > 0).length, 159)
  assert.deepEqual([days.short.may, days.judged.may], [['2026-05-20'], ['2026-07-15']])
  says(6, /다섯 가지를 바로잡습니다[\s\S]*안전 필터[^.]*기록에는 이유가 없습니다[\s\S]*159번[\s\S]*360건을 다시 보냈다고 썼지만, 그러지 않았습니다[\s\S]*5월 20일[^.]*7월 15일/, /Five corrections[\s\S]*safety filter[^.]*\." The record gives no reason[\s\S]*159 times[\s\S]*360 requests with the short questions again\. We had not[\s\S]*May 20[^.]*July 15/)
  // The practice numbers in the source list, beside what was measured in their place.
  assert.equal(practice.hidden, 310.5)
  const measured = short.settings.find((row) => row[0] === 'may' && row[2] === 'xhigh')
  assert.equal((measured[5] / measured[3]).toFixed(1), '0.6')
  for (const language of ['ko', 'en']) assert.match(notes[language].evidence.find((source) => source.id === 'practice').detail, /310\.5[\s\S]*0\.6/)
})
