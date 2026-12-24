// Counts the numbers of the text again from the data file, and holds on to what the note does not claim. The numbers of its charts
// have a test of their own, and note-charts-extracts.test.mjs holds the data file against the records of the two repositories.
import assert from 'node:assert/strict'
import test from 'node:test'
import YAML from 'yaml'

import { importSource, loadNotes, readRepoFile } from '../note-text.mjs'

const [facts, { noteText, wholeNote }, { plainWords }] = await Promise.all([readRepoFile('data/notes/charts/when-an-ai-never-finishes.yaml').then(YAML.parse), loadNotes(), importSource('src/notes/proseLinks.ts')])
const LANGUAGES = ['ko', 'en']
const note = Object.fromEntries(LANGUAGES.map((language) => [language, wholeNote('agent', language)]))
/** Paragraph `place` of section `section`, both counted from 1 like the page does. */
const paragraph = (language, section, place) => plainWords(note[language].sections[section - 1].paragraphs[place - 1])
const sum = (list, of = (one) => one) => list.reduce((total, one) => total + of(one), 0)
const share = (part, whole, digits = 0) => `${((part / whole) * 100).toFixed(digits)}%`
/** Says in both languages. `amount` is written as each of them writes it. */
const holds = (section, place, [korean, english]) => {
  for (const words of korean) assert.ok(paragraph('ko', section, place).includes(words), `section ${section}, paragraph ${place}: "${words}" is not in: ${paragraph('ko', section, place)}`)
  for (const words of english) assert.ok(paragraph('en', section, place).includes(words), `section ${section}, paragraph ${place}: "${words}" is not in: ${paragraph('en', section, place)}`)
}
const cents = (usd) => Math.round(usd * 100)

// ── The small test ──
const small = facts.short_runs.map(([question, setup, attempt, calls, uses, first, again, later, written, hidden, points]) => {
  const [read, wrote] = facts.prices[setup === 'gpt-4o' ? 'gpt-4o' : 'gpt-5.2']
  const reading = ((first + again + later) * read) / 1e6
  return { question, setup, attempt, calls, uses, points, reading, usd: reading + ((written + hidden) * wrote) / 1e6 }
})
const tools = new Map(facts.questions.map(([question, expected]) => [question, expected]))

test('section 1: the run with five calls, its price and the question it is compared with', () => {
  const run = small.find((one) => one.question === 18 && one.setup === 'none' && one.attempt === 3)
  const [, , , said, points] = facts.question_18.find(([, setup, attempt]) => setup === 'none' && attempt === 3)
  assert.deepEqual([run.calls, said, points], [5, ['nothing', 'found', 'refused', 'calculated'], 2])
  holds(1, 1, [['12,090', '7%', `모델을 ${run.calls}번`], ['12,090', '7%', `${run.calls} calls to the model`]])
  assert.equal(13000 - 13000 * 0.07, 12090)
  const shortest = small.find((one) => one.question === 5 && one.setup === 'none' && one.attempt === 1)
  const thousand = (run.usd * 1000).toFixed(2)
  assert.ok(run.usd / shortest.usd > 6 && run.usd / shortest.usd < 7 && shortest.calls === 1)
  holds(1, 3, [[`1,000번 시킨다고 치면 ${thousand}달러`, '6배가 넘습니다', `${facts.longest_call}토큰`], [`Done 1,000 times it would cost $${thousand}`, 'more than 6 times', `${facts.longest_call} tokens`]])
})

test('section 2: 360 runs of three kinds of questions, and what reading and the setting cost', () => {
  const kinds = [0, 1, 2].map((kind) => [...tools.values()].filter((expected) => Math.min(expected, 2) === kind).length)
  assert.equal(new Set(small.map((run) => `${run.question} ${run.setup} ${run.attempt}`)).size, 360)
  holds(2, 1, [[`질문 ${tools.size}개 가운데 ${kinds[0]}개는`, `${kinds[1]}개는`, `${kinds[2]}개는`, `모두 ${small.length}번`], [`Of the ${tools.size} questions, ${kinds[0]} need no tool, ${kinds[1]} need one tool once, and ${kinds[2]} need several steps`, `${small.length} runs in all`]])
  const total = (setup) => sum(small.filter((run) => run.setup === setup), (run) => run.usd)
  const times = (total('xhigh') / total('none')).toFixed(1)
  // Of GPT-5.2 alone, whose settings the sentence compares.
  const newer = small.filter((run) => run.setup !== 'gpt-4o')
  const reading = share(sum(newer, (run) => run.reading), sum(newer, (run) => run.usd))
  holds(2, 2, [[`여기서는 모두 합쳐 ${times}배`, `GPT-5.2에 든 비용의 ${reading}가 글을 읽히는 값`], [`here it is ${times} times over all the questions`, `${reading} of what GPT-5.2 cost in this test was for reading text`]])
  // "Hardly changes however long the model thinks": reading cost nearly the same at every setting of GPT-5.2.
  const settings = ['none', 'low', 'medium', 'high', 'xhigh'].map((setup) => sum(small.filter((run) => run.setup === setup), (run) => run.reading))
  assert.ok(Math.max(...settings) / Math.min(...settings) < 1.05)
})

test('section 2: which runs did not pass and why, and that our report explained three of them wrongly', () => {
  const missed = small.filter((run) => run.points < 2)
  const by = (question) => missed.filter((run) => run.question === question).length
  const questions = new Set(missed.map((run) => run.question)).size
  const nowhere = facts.question_18.filter(([, , , uses]) => uses.length && !uses.includes('found'))
  assert.ok(nowhere.every(([, , , uses, points]) => uses[0] === 'nothing' && uses[1] === 'nothing' && points === 0))
  holds(2, 3, [[`실행 ${missed.length}개는 질문 ${questions}개에서만`, `그중 ${by(18)}개가`, `그 ${by(18)}개 가운데 ${nowhere.length}개는 두 번 찾고도`, `제목 ${facts.searched.titles}개`], [`The ${missed.length} runs that did not pass belong to only ${questions} questions, and ${by(18)} of them`, `In ${nowhere.length} of these ${by(18)} the second search found nothing`, `knows ${facts.searched.titles} titles`]])
  // What our own instructions asked for, in the words of the records.
  assert.deepEqual([facts.told.after_nothing, facts.told.at_the_end], ['retry once with a clearer query', 'rounded down to whole employees'])
  assert.ok(facts.question_18.filter(([, , , uses]) => uses.includes('refused')).length === 12 && !facts.told.calculator.includes('floor'))
  holds(2, 4, [['"no results"나 오류가 나오면 더 분명한 말로 한 번 더', '소수점 아래를 버리라는 말', '모델이 그러려고 부른 함수는 계산기에 없었습니다', '그렇게 돌려 보지는 않았습니다'], ['once more in clearer words after "no results" or an error', 'round down to whole employees, which the model tried to do with a function the calculator does not have', 'we have not tried that']])
  const untooled = small.filter((run) => tools.get(run.question) === 0)
  assert.deepEqual([untooled.length, sum(untooled, (run) => run.uses)], [108, 0])
  assert.ok(missed.filter((run) => run.question === 1).every((run) => run.setup === 'gpt-4o' && run.points === 1))
  assert.deepEqual([by(1), facts.greeting.blamed_on_a_tool, facts.greeting.answers.length], [3, 3, 1])
  // One sentence was asked for, and the answer has two.
  assert.equal(facts.greeting.answers[0].match(/[.!?]/g).length, 2)
  holds(2, 5, [[`나머지 실행 ${by(1)}개`, '두 문장으로 답해', `실행 ${untooled.length}개`, '틀렸습니다'], [`other ${by(1)} runs`, 'answered in two', `${untooled.length} runs`, 'That is wrong']])
})

// ── The computer tasks ──
const [full, discount, wrote] = facts.prices['gpt-5.4']
const cost = (read, cached, written) => ((read - cached) * full + cached * discount + written * wrote) / 1e6
const graded = facts.graded.map(([task, way, calls, read, cached, written, passed, , pieces, before, after, handed]) => ({ task: facts.tasks[task], way, calls, read, cached, passed: passed === 1, pieces, removed: before - after, handed, usd: cost(read, cached, written) }))
const others = facts.others.map(([task, way, calls, read, cached, written, end, minutes]) => ({ task, way, calls, end, minutes, usd: cost(read, cached, written) }))
const open = [...others.filter((run) => run.end === 'no-grade'), ...facts.cut_off.map(([task, way, calls, usd, why]) => ({ task, way, calls, usd, why }))]
const all = (runs) => sum(runs, (run) => run.usd)

test('section 3: 104 runs in four ways, and what became of the text', () => {
  const [switched, plain] = [graded.filter((run) => run.way > 0), graded.filter((run) => run.way === 0)]
  const [changed, untouched] = [switched.filter((run) => run.pieces), switched.filter((run) => !run.pieces)]
  assert.deepEqual([facts.tasks.length, graded.length, switched.length], [26, 104, 78])
  holds(3, 1, [[`컴퓨터 작업 ${facts.tasks.length}개`, `모두 ${graded.length}번`, `앞의 ${facts.shortening.squeez_lines}줄만`], [`${facts.tasks.length} computer tasks`, `${graded.length} runs in all`, `the first ${facts.shortening.squeez_lines} lines`]])
  // Background: how the model was run.
  assert.equal(facts.thinking, 'none')
  assert.ok(note.ko.background.paragraphs[2].includes('생각하는 기능은 껐습니다') && note.en.background.paragraphs[2].includes('with its thinking before the answer switched off'))
  // The line that lost its word, as the two texts quote it.
  assert.ok(facts.shortening.before.endsWith('denied execution of start.') && facts.shortening.after.replace(/[^a-z]/g, '') === 'execution')
  holds(3, 4, [['모델 없이 시험했을 때', '"denied execution of start"', '"execution"만', `정가의 ${share(discount, full)}만 받을 때가 있는데`, '이 기록으로 알 수 없습니다'], ['In a trial without a model', '"denied execution of start"', 'only "execution" was left', `sometimes charges only ${share(discount, full)} of the full price`, 'These records cannot tell us']])
  // "Sometimes": the discount never came in 21 runs, though each of them made several calls.
  const never = graded.filter((run) => run.cached === 0)
  assert.ok(never.length === 21 && never.every((run) => run.calls > 1) && never.some((run) => run.way === 0))
  const calls = graded.map((run) => run.calls)
  const dearest = Math.max(...graded.map((run) => run.usd)).toFixed(2)
  assert.equal(cents(Math.min(...graded.map((run) => run.usd))), 1)
  const passed = graded.filter((run) => run.passed).length
  const removed = share(sum(changed, (run) => run.removed), sum(changed, (run) => run.read + run.removed), 1)
  const kept = untouched.filter((run) => run.handed === 0).length
  assert.ok(changed.every((run) => run.handed >= run.pieces))
  holds(3, 2, [[`${Math.min(...calls)}번에서 ${Math.max(...calls)}번`, `1센트에서 ${dearest}달러`, `${graded.length}개 가운데 ${passed}개`, `${changed.length}개뿐이고, 그 ${changed.length}개에서도 줄어든 것은 읽었을 글의 ${removed}였습니다`, `${switched.length}개 가운데 ${kept}개에서는 넘긴 글이 하나도 없었습니다`], [`between ${Math.min(...calls)} and ${Math.max(...calls)} times`, `from 1 cent to $${dearest}`, `Of the ${graded.length} runs, ${passed} passed`, `only ${changed.length} had any text removed, and even those lost just ${removed} of`, `in ${kept} of the ${switched.length} runs nothing at all was handed over`]])

  const times = (run) => run.usd / plain.find((one) => one.task === run.task).usd
  const [far, near] = [untouched.map(times), changed.map(times)]
  const verdicts = untouched.filter((run) => run.passed !== plain.find((one) => one.task === run.task).passed).length
  const between = far.filter((one) => one > 0.5 && one < 2).length
  holds(3, 3, [[`아무것도 줄지 않은 ${untouched.length}개`, `프로그램 없이 돌린 실행의 ${Math.min(...far).toFixed(2)}배에서 ${Math.round(Math.max(...far))}배`, `(${between}개는 절반에서 두 배 사이)`, `${verdicts}개는 통과 여부까지`, '알 수 없습니다', '어느 것이 낫다고는 말하지 않겠습니다', `${Math.min(...near).toFixed(2)}배에서 ${Math.max(...near).toFixed(2)}배`], [`The ${untouched.length} runs in which nothing was removed`, `from ${Math.min(...far).toFixed(2)} to ${Math.round(Math.max(...far))} times`, `(${between} of them between half and double)`, `in ${verdicts} of them the verdict`, 'we cannot say how much', 'we do not say here which of the three is better', `from ${Math.min(...near).toFixed(2)} to ${Math.max(...near).toFixed(2)} times`]])
})

test('section 4: the table left out the runs that took four fifths of the money', () => {
  assert.equal(new Set(graded.map((run) => run.task)).size * 4, graded.length)
  const passed = graded.filter((run) => run.passed).length
  holds(4, 1, [[`${cents(all(graded) / graded.length)}센트`, `${cents(all(graded) / passed)}센트`], [`${cents(all(graded) / graded.length)} cents`, `${cents(all(graded) / passed)} cents`]])
  const long = open.filter((run) => run.minutes)
  const why = (one) => open.filter((run) => run.why === one).length
  assert.ok(long.every((run) => run.minutes > 600) && all(open) / all(graded) > 5 && facts.waited.minutes / 60 > 6.8 && facts.waited.minutes < 420)
  // At least so many were never graded: those with a cost and those without one.
  const ungraded = open.length + sum(Object.values(facts.cut_off_without_cost))
  holds(4, 2, [
    [`적어도 ${ungraded}개`, `적혀 있는 ${open.length}개에만 ${all(open).toFixed(2)}달러`, `${all(graded).toFixed(2)}달러의 5배가 넘습니다`, `${long.length}개는 10시간`, `${all(long).toFixed(2)}달러`, '거의 7시간', `나머지 ${open.length - long.length}개는 사고로`, `${why('stopped-waiting')}개는 우리 프로그램에 원래 들어 있던 대기 시간`, `${why('switched-off')}개는 일을`, `${why('service-error')}개는 AI`, '누가 껐는지는 기록에 없습니다'],
    [`at least ${ungraded} more runs`, `on record for ${open.length} of them`, `those ${open.length} alone cost $${all(open).toFixed(2)}`, `more than 5 times the $${all(graded).toFixed(2)}`, `In ${long.length} of the ${open.length}`, `$${all(long).toFixed(2)}`, 'almost 7 hours', `The other ${open.length - long.length} were cut off`, `In ${why('stopped-waiting')} of these a waiting time built into our program`, `In ${why('switched-off')} the machine`, `in ${why('service-error')} the AI service`, 'do not say by whom'],
  ])

  const [good, bad] = [true, false].map((wanted) => [...graded.filter((run) => run.passed === wanted), ...others.filter((run) => run.end === (wanted ? 'passed' : 'not-passed'))])
  const every = [...good, ...bad, ...open]
  const parts = [good, bad, open].map((runs) => share(all(runs), all(every)))
  // The three groups that make up the sum, so that a reader can add them up too.
  const outside = others.filter((run) => run.end !== 'no-grade')
  assert.equal(graded.length + open.length + outside.length, every.length)
  assert.ok(outside.every((run) => others.some((other) => other.task === run.task && other.end === 'no-grade') && !graded.some((other) => other.task === run.task)))
  holds(4, 3, [
    [`${every.length}개, ${all(every).toFixed(2)}달러`, '비용이 하나하나 공개된 것을 모두', `표의 ${graded.length}개와 채점을 받지 못한 ${open.length}개`, `표에서 빠진 ${outside.length}개입니다. ${open.length}개의 비용은`, '모두 더한 값은 이 글을 쓰면서 냈습니다', `${good.length}개에 ${parts[0]}`, `${bad.length}개에 ${parts[1]}`, `${open.length}개에 ${parts[2]}`],
    [`add up to ${every.length}, and they cost $${all(every).toFixed(2)}`, 'whose own cost is public', `the ${graded.length} of the table, the ${open.length} without a grade, and ${outside.length} that were graded but left out`, `the costs of the ${open.length} here and there`, 'we added it up for the note', `${good.length} runs that passed took ${parts[0]}`, `${bad.length} that did not pass ${parts[1]}`, `${open.length} that were never graded ${parts[2]}`],
  ])
  // The summary and the card say the same, and say that it is a share of the runs whose cost is public.
  assert.ok(note.ko.thesis.startsWith('비용이 공개된') && note.en.thesis.startsWith(`We know what ${every.length} runs`))
  for (const [language, words] of [['ko', '비용이 공개된'], ['en', 'whose cost is public']]) assert.ok(noteText[language].entries.find((entry) => entry.slug === 'when-an-ai-never-finishes').answer.includes(words))
  for (const language of LANGUAGES) {
    const { answer } = noteText[language].entries.find((entry) => entry.slug === 'when-an-ai-never-finishes')
    for (const words of [String(every.length), String(open.length), parts[2]]) for (const text of [note[language].thesis, answer]) assert.ok(text.includes(words), `${words}: ${text}`)
    assert.ok(note[language].thesis.includes(all(every).toFixed(2)))
  }
  const longest = others.at(-1)
  assert.equal(longest.task, 'tune-mjcf', 'the note begins with another task than the simulation')
  for (const language of LANGUAGES) for (const words of [String(longest.calls), longest.usd.toFixed(2), '10']) assert.ok(note[language].dek.includes(words), words)
})

test('section 4: the simulation and the cipher passed cheaply twice, and each had a run without an end', () => {
  const [short, longer] = others.filter((run) => run.task === 'tune-mjcf' && run.end === 'passed')
  holds(4, 4, [
    [`시뮬레이션도 다른 두 실행에서는 ${short.calls}번 만에 ${cents(short.usd)}센트로, ${longer.calls}번 만에 ${longer.usd.toFixed(2)}달러로 통과`],
    [`passed in two other runs, after ${short.calls} calls for ${cents(short.usd)} cents and after ${longer.calls} calls for $${longer.usd.toFixed(2)}`],
  ])
  // The source calls the two tasks by other names than the text does, and says so.
  for (const language of LANGUAGES) for (const name of ['tune-mjcf', 'feal-linear-cryptanalysis']) assert.ok(note[language].evidence.find((source) => source.id === 'ten-runs').detail.includes(name))
  const own = others.filter((run) => run.task === 'feal-linear-cryptanalysis')
  const [quick, slower] = own.filter((run) => run.end === 'passed')
  const endless = own.find((run) => run.end === 'no-grade')
  const wrong = own.filter((run) => run.end === 'not-passed')
  assert.deepEqual([own.length, wrong.length], [4, 1])
  holds(4, 4, [
    [`${endless.calls}번`, `${endless.usd.toFixed(2)}달러`, `${quick.calls}번과 ${slower.calls}번`, `${cents(quick.usd)}센트와 ${cents(slower.usd)}센트`, `${wrong[0].calls}번을 부르고 ${wrong[0].usd.toFixed(2)}달러를 쓴 뒤 통과하지 못했습니다`, '모릅니다'],
    [`${endless.calls} times`, `$${endless.usd.toFixed(2)}`, `${quick.calls} and ${slower.calls} calls`, `${cents(quick.usd)} and ${cents(slower.usd)} cents`, `did not pass after ${wrong[0].calls} calls and $${wrong[0].usd.toFixed(2)}`, 'We do not know'],
  ])
  holds(4, 5, [['말할 수 없습니다'], ['we cannot say']])
})

test('section 5: the old limit, the new rules, and that nobody has tried them', () => {
  const { runs, graded: marked, by_the_clock: late, service_errors: refused, incomplete } = facts.with_limits
  assert.equal(marked + late + refused + incomplete, runs)
  const long = others.filter((run) => run.minutes).length
  holds(5, 1, [[`${facts.limits_off.calls}번까지만`, '그날 밤 우리가 정해 둔', `실행 ${long}개`, `9월 15일에 한도를 두고 돌린 실행 ${runs}개(우리 프로그램을 바로잡으며 돌린 것은 뺐습니다) 가운데 채점까지 간 것은 ${marked}개뿐이고, ${late}개는 시간이 다 돼서, ${refused + incomplete}개는 오류로`], [`no more than ${facts.limits_off.calls} times`, 'That night we switched off every limit we had set', `the ${long} runs of 10 hours`, `of the ${runs} runs made on September 15 with our limits still on (not counting those made while we were fixing our own program)`, `only ${marked} were graded: ${late} were cut off because their time was up, and ${refused + incomplete} ended in an error`]])
  assert.equal(facts.limits_off.korean_time, '2026-09-15 22:40')
  const { calls, minutes, wait_minutes: wait, last_calls: last, different } = facts.rule
  holds(5, 2, [[`호출 ${calls}번, 시간 ${minutes}분`, `시간 ${wait}분`, `마지막 호출 ${last}번`, `서로 다른 짝이 ${different}가지도`, '"모름"'], [`${calls} calls, ${minutes} minutes, or ${wait} minutes`, `last ${last} calls`, `fewer than ${different} different pairs of a command and its result`, '"unknown."']])
  const passes = [...graded.filter((run) => run.passed), ...others.filter((run) => run.end === 'passed')].map((run) => run.calls)
  holds(5, 3, [[`${calls}번이 정답은 아닙니다`, `${Math.max(...passes)}번이 필요`, '아직 시험하지 않았습니다'], [`nothing special about ${calls}`, `have had to be ${Math.max(...passes)}`, 'We have not yet tested']])
  for (const language of LANGUAGES) assert.match(noteText[language].entries.find((entry) => entry.slug === 'when-an-ai-never-finishes').limit, /아직 시험하지 않았습니다|have not yet tested/)
})

test('section 6: what the note cannot say stays in it', () => {
  const hundred = sum(facts.repeated.rounds.map(() => facts.repeated.passed.length))
  const { wrong_checks: wrong, unchecked } = facts.repeated
  // What failed there is either one of the two or was never looked into, so two is the least.
  assert.equal(hundred - sum(facts.repeated.passed, ([, passed]) => passed), wrong + unchecked)
  for (const language of LANGUAGES) assert.ok(note[language].evidence.find((source) => source.id === 'repeated').detail.includes(String(unchecked)))
  const cut = sum(Object.values(facts.cut_off_without_cost))
  const unpriced = facts.chosen_without_cost + cut
  holds(6, 1, [
    [`질문 ${facts.questions.length}개`, '사람이 확인하지 않았습니다', `${facts.collection}개 가운데`, `${hundred}번 가운데 적어도 ${wrong}번은`, `적어도 ${unpriced}개 더 있으니(채점 전에 끊긴 ${cut}개와, 과제를 고르려고 먼저 돌려 본 ${facts.chosen_without_cost}개)`, '실험 전체의 값은 아닙니다', '사무 업무에서도 이런지는 모릅니다'],
    [`${facts.questions.length} questions`, 'no person checked', `the ${facts.collection} in the collection`, `in at least ${wrong} of ${hundred} other runs`, `At least ${unpriced} more runs`, `(${cut} that were cut off, and ${facts.chosen_without_cost} made beforehand to choose the tasks)`, 'nor the 80% holds for the whole experiment', 'we do not know whether office work'],
  ])
  holds(6, 2, [['시험해 보지는 않았습니다'], ['we have not tested whether they help']])
  for (const language of LANGUAGES) assert.equal(note[language].sections[5].points.length, 4)
  // Prices are named with their days in the sources, and the amounts are never called a bill.
  for (const [id, korean, english] of [['prices-may', '2026년 5월 19일', 'May 19, 2026'], ['prices-september', '2026년 9월 15일', 'September 15, 2026']]) {
    assert.ok(note.ko.evidence.find((source) => source.id === id).detail.includes(korean) && note.en.evidence.find((source) => source.id === id).detail.includes(english), id)
  }
  assert.deepEqual([facts.prices.small_day, facts.prices.large_day], ['2026-05-19', '2026-09-15'])
  assert.match(note.ko.background.paragraphs[3], /청구서에 나온 금액이 아닙니다/)
  assert.match(note.en.background.paragraphs[3], /None of it comes from a bill/)
  // Who opened and counted the records.
  assert.match(note.ko.background.paragraphs[3], /사람이 아니라 AI 도우미/)
  assert.match(note.en.background.paragraphs[3], /by AI assistants, not by a person/)
})
