// The numbers in the text of the note about a small model on a rented GPU, each counted again here from the data file
// and looked for in both languages, and the limits the note may not lose when somebody shortens it.
import assert from 'node:assert/strict'
import test from 'node:test'
import YAML from 'yaml'

import { importSource, loadNotes, readRepoFile } from '../note-text.mjs'

const facts = YAML.parse(await readRepoFile('data/notes/charts/is-your-own-gpu-cheaper.yaml'))
const [{ wholeNote, noteText }, { plainWords }] = await Promise.all([loadNotes(), importSource('src/notes/proseLinks.ts')])
const notes = { ko: wholeNote('serving', 'ko'), en: wholeNote('serving', 'en') }
const cardOf = (language) => noteText[language].entries.find((entry) => entry.slug === 'is-your-own-gpu-cheaper')

/** One section, counted from 1, as it is read. */
const section = (number) => (language) => {
  const { paragraphs, points = [], callout = '' } = notes[language].sections[number - 1]
  return plainWords([...paragraphs, ...points, callout].join(' '))
}
const [price, first, line, api, training, idle] = [1, 2, 3, 4, 5, 6].map(section)
const before = (language) => plainWords(notes[language].background.paragraphs.join(' '))
const summary = (language) => notes[language].thesis
const card = (language) => `${cardOf(language).answer} ${cardOf(language).limit}`
/** Both languages say it in that place. A slot holds a number that was counted here, never one that was typed. */
const says = (place, korean, english) => { for (const [language, text] of [['ko', korean], ['en', english]]) assert.ok(place(language).includes(text), `${language}: "${text}" is not in: ${place(language)}`) }

const written = (value, digits = 0) => value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const percent = (part, whole, digits = 0) => written((100 * part) / whole, digits)
const { served, at_once: atOnce, apis, right, long_answers: long, first_word: word, recipes } = facts
const asked = atOnce.questions
/** Cents for 1,000 questions, from the seconds they take. */
const cents = (seconds) => (seconds * facts.price.gpu_hour) / 36
const byServer = (row) => cents(1000 / row.per_second)
const at = (rows, count) => rows.find((row) => row.at_once === count)
const apiOf = (model) => apis.find((one) => one.model === model)
const luna = apiOf('gpt-6-luna')
const inTurn = [at(served.original_not_reused, 1), at(served.original_reused, 1), at(served.original_reused, 8)].map(byServer).concat(cents((1000 * atOnce.original_seconds) / asked))
const [dear, reused, eight, cheap] = inTurn.map((value) => written(value, 1))

test('before you read: what was run, on what and for how much', () => {
  says(before, `기출문제 ${written(asked)}개`, `${written(asked)} past questions`)
  says(before, `시간당 ${facts.price.gpu_hour}달러`, `$${facts.price.gpu_hour} an hour`)
  says(before, `${apis.length}개를 썼습니다`, `we used ${apis.length} APIs`)
  // The words every note with prices shares, and what this model and these questions may not be used for.
  says(before, '이 글의 금액은 모두 기록에 남은 사용량과 공개 정가로 계산한 것이고, 청구서에 나온 금액이 아닙니다.', 'Every amount in this note is worked out from recorded use and public list prices. None of it comes from a bill.')
  says(before, '토큰은 AI 서비스가 글의 양을 세고 요금을 매기는 단위입니다.', 'a token is the unit in which AI services count text and charge for it.')
  says(before, '진료나 건강 상담에 쓰려고 만든 것이 아닙니다', 'not meant for medical advice.')
  says(before, '합계만 싣습니다', 'only totals appear here')
})

test('the summary and the card: the prices, who got more right, and 2 million questions a day', () => {
  const better = apis.filter((one) => one.right > right.original).length
  says(summary, `1,000문항에 ${cheap}센트로 유료 API ${apis.length}개 어느 것보다`, `1,000 questions for ${cheap} cents when it got them all at once, less than any of the ${apis.length} paid APIs`)
  // The prices with a server: every speed that was measured with new questions, in its original size.
  const byAnyServer = [...served.original_not_reused, ...served.original_reused].map(byServer)
  assert.deepEqual([written(Math.min(...byAnyServer), 1), written(Math.max(...byAnyServer), 1)], [eight, dear])
  says(summary, `서버를 띄워 들어오는 대로 풀면 ${eight}센트에서 ${dear}센트`, `for ${eight} to ${dear} cents through a server that answers them as they come in`)
  // Neither price is that of a server that waits for questions, or nobody would need 2 million a day.
  says(summary, '둘 다 GPU가 잠시도 쉬지 않을 때의 값', 'both prices assume a GPU that is never idle')
  says(summary, `맞힌 문항도 API ${better}개가 더 많았습니다`, `${better} of the APIs got more answers right`)
  const good = apis.filter((one) => one.right > 0.95 * asked).sort((a, b) => a.dollars - b.dollars)
  assert.deepEqual([good[0].model, good.length], ['gpt-6-luna', 4])
  says(summary, `95% 넘게 맞힌 API 가운데 가장 싼 것(${written(luna.dollars * 100, 1)}센트)`, `the cheapest API that got more than 95% right (${written(luna.dollars * 100, 1)} cents)`)
  const meets = (24 * facts.price.gpu_hour) / (luna.dollars / 1000)
  assert.ok(Math.abs(meets - 2_000_000) < 10_000)
  says(summary, '하루 200만 문항쯤', 'about 2 million questions a day')
  assert.ok(apis.every((one) => one.dollars * 100 > inTurn[3]), 'an API costs less than everything at once')
  says(card, `${cheap}센트로, 유료 AI 서비스 ${apis.length}개 어느 것보다`, `${cheap} cents, less than with any of ${apis.length} paid AI services`)
  // Not the same ten are cheaper and better: one of each is only one of the two.
  const cheaper = apis.filter((one) => (one.dollars / 1000) * 100_000 < 24 * facts.price.gpu_hour)
  assert.equal(cheaper.length, 10)
  says(card, `하루 10만 문항까지도 ${apis.length}개 중 ${cheaper.length}개가 더 싸고, 그중 ${cheaper.filter((one) => one.right > right.original).length}개는 맞힌 문항도 더 많습니다`, `${cheaper.length} of the ${apis.length} are cheaper even at 100,000 questions a day, and ${cheaper.filter((one) => one.right > right.original).length} of those ${cheaper.length} also got more answers right`)
  // What these prices are, and what was not compared.
  says(card, '공개 정가로 한 계산이고, 답이 얼마나 빨리 오는지는 견주지 않았습니다', 'calculations from public list prices, and we did not compare how quickly the answers come')
  says(summary, '한 번씩만 쟀고, 우리 구성 탓에 필요 이상으로 비싸게 나왔을 수 있습니다', 'measured only once each, and our own setup may have made them higher than they need to be')
})

test('section 1: the same GPU, four ways to hand over the questions', () => {
  const [one, many] = [long.original_seconds[0], long.original_seconds.at(-1)].map((value) => written(value, 1))
  says(price, `${one}초가 걸렸습니다. 그런데 ${long.together.at(-1)}개를 한꺼번에 시켜도 ${many}초`, `took ${one} seconds. But when we asked for ${long.together.at(-1)} of them at once, all were finished after ${many} seconds`)
  says(price, `글의 ${percent(word.shared_tokens, word.tokens_of_a_question)}%`, `${percent(word.shared_tokens, word.tokens_of_a_question)}% of what the model reads`)
  says(price, `${dear}센트, ${reused}센트, ${eight}센트, ${cheap}센트`, `from ${dear} cents to ${reused}, to ${eight} and finally to ${cheap}`)
  assert.ok(inTurn.every((value, step) => step === 0 || value < inTurn[step - 1]))
  assert.equal(Math.round(inTurn[0] / inTurn[3]), 12)
  says(price, '12배 차이', 'a factor of 12')
  // The first way had switched off what is on from the start, so the factor from there is told too.
  says(price, `vLLM의 기본 설정대로 하나씩 보낼 때(${reused}센트)와 견줘도 ${Math.round(inTurn[1] / inTurn[3])}배`, `at the default setting of vLLM (${reused} cents) it is still a factor of ${Math.round(inTurn[1] / inTurn[3])}`)
  says(price, '첫 번째 방법을 잴 때는 일부러 껐습니다', 'for the first way we had switched it off')
  // "Less than a quarter", by the last step alone. In cents it is the smallest of the three drops, so the text may not call it the largest.
  assert.ok(inTurn[3] < inTurn[2] / 4 && inTurn.slice(1, 3).every((value, step) => value > inTurn[step] / 2))
  assert.ok(inTurn[2] - inTurn[3] < Math.min(inTurn[0] - inTurn[1], inTurn[1] - inTurn[2]))
  says(price, '마지막 단계 하나로 값이 반의반 아래로', 'The last step alone cut the price to less than a quarter')
  says(price, `걸린 ${atOnce.original_loading_seconds}초까지 넣으면`, `took ${atOnce.original_loading_seconds} seconds, and with that included`)
  says(price, `GPU를 ${written(right.training_seconds / 60)}분 쓴 값(정가로 ${written((right.training_seconds / 3600) * facts.price.gpu_hour, 2)}달러)`, `${written(right.training_seconds / 60)} minutes of the GPU, or $${written((right.training_seconds / 3600) * facts.price.gpu_hour, 2)}`)
  assert.ok((atOnce.original_seconds + atOnce.original_loading_seconds) / atOnce.original_seconds > 2)
})

test('section 2: the compressed copy cost more in all nine conditions', () => {
  const size = facts.size_gib
  says(first, `${written(size.original, 1)}기가바이트(GiB)이던 파일을 ${written(size.compressed, 1)}기가바이트로`, `from ${written(size.original, 1)} GiB down to ${written(size.compressed, 1)} GiB`)
  says(first, `${written(atOnce.original_seconds)}초, 압축한 모델은 ${written(atOnce.compressed_seconds)}초`, `needed ${written(atOnce.original_seconds)} seconds and the compressed copy ${written(atOnce.compressed_seconds)}`)
  const times = ['not_reused', 'reused'].flatMap((way) => served[`original_${way}`].map((row, place) => row.per_second / served[`compressed_${way}`][place].per_second)).concat(atOnce.compressed_seconds / atOnce.original_seconds)
  assert.ok(times.length === 9 && times.every((one) => one > 1))
  const [least, most] = [Math.min(...times), Math.max(...times)].map((value) => written(value, 1))
  says(first, `${times.length - 1}가지 조건 모두에서 원래 크기의 모델보다 비쌌고, 앞서 통째로 넘겼을 때도 그랬습니다. 값은 ${least}배에서 ${most}배`, `in all ${times.length - 1} conditions, as it had with everything at once: from ${least} to ${most} times`)
  says(first, `${written(right.original)}개에서 ${written(right.compressed)}개로`, `${written(right.compressed)} of the ${written(asked)} instead of ${written(right.original)}`)
  assert.equal(right.original - right.compressed, right.compressed_pairs[0] - right.compressed_pairs[1])
  // Sooner finished only with long answers, and there up to 4 at a time: without a server, and through it. With short ones never.
  long.together.forEach((count, place) => assert.equal(long.compressed_seconds[place] < long.original_seconds[place], count <= 4, `${count} together`))
  long.served_at_once.forEach((count, place) => assert.equal(long.compressed_per_second[place] > long.original_per_second[place], count <= 4, `${count} at a time`))
  says(first, '공개된 기록에서 압축한 모델이 답을 더 빨리 마친 것은 긴 답을 한 번에 4개 이하로 시켰을 때뿐', 'In the published records, the only time it finished its answers sooner was with long answers, no more than 4 at a time')
  says(first, '형식 하나를 GPU 한 종류에서', 'one storage format on one kind of GPU')
  // The other compressed copy, trained further, is told where the sizes are.
  for (const language of ['ko', 'en']) assert.ok(notes[language].evidence.find(({ id }) => id === 'sizes').detail.includes(written(right.compressed_and_trained)), language)
})

test('section 3: the queue in front of the model, said as carefully as it was measured', () => {
  says(line, `1,000문항에 ${eight}센트로 가장 낮았고`, `lowest at 8, with ${eight} cents per 1,000 questions`)
  assert.equal(Math.min(...served.original_reused.map(byServer)), inTurn[2])
  assert.equal(at(served.original_reused, 64).in_time, 0)
  says(line, `${served.questions}개가 모두 늦었습니다`, `all ${served.questions} answers were late`)
  const alone = asked / atOnce.original_seconds
  const many = served.original_reused.filter((row) => row.at_once >= 8).map((row) => row.per_second)
  const [slow, fast] = [Math.min(...many), Math.max(...many)].map((value) => written(value))
  says(line, `1초에 ${written(alone)}문항을 풀었는데, 서버를 거치면 8개 이상씩 보내도 ${slow}~${fast}문항`, `answered ${written(alone)} questions a second. Through the server it stayed between ${slow} and ${fast}`)
  const copy = Math.max(...served.compressed_reused.map((row) => row.per_second))
  says(line, `1초에 ${written(copy, 1)}문항, 서버 없이 한꺼번에 넘겼을 때가 ${written(asked / atOnce.compressed_seconds, 1)}문항`, `${written(copy, 1)} questions a second at its best on the server, and ${written(asked / atOnce.compressed_seconds, 1)} with everything at once`)
  // "Almost 2 seconds", near the end of the queue, with either model, and how many a second get through at 8, 32 and 64 at a time.
  const through = [word.slowest_in_100_original_ms, word.slowest_in_100_compressed_ms].flatMap((slowest) => {
    assert.ok(slowest[3] > 1700 && slowest[3] < 2000)
    return [8, 32, 64].map((count, place) => (1000 * count) / slowest[place + 1])
  })
  assert.ok(through.every((one) => written(1 / one, 2) === '0.03'))
  says(line, `1초에 ${Math.floor(Math.min(...through))}~${Math.floor(Math.max(...through))}개가 지나갑니다`, `lets ${Math.floor(Math.min(...through))} to ${Math.floor(Math.max(...through))} pass in 1 second`)
  says(line, '기다린 시간을 한 번에 보낸 수로 나누면 한 문항에 0.03초쯤', 'Divided by the number sent at a time, the wait near the end comes to about 0.03 seconds for each question')
  // What section 1 promises to look into: a possible reason, not one that was measured.
  says(line, '이 줄이 없었기 때문일 수 있습니다', 'That may also be why the last of the four ways')
  // What does not fit is told too: one speed above that, and the slower one with everything read.
  assert.ok(Math.max(...many) > Math.max(...through) && served.original_not_reused.slice(1).every((row) => written(row.per_second) === '26'))
  says(line, `8개씩일 때의 ${fast}문항은 이보다 빠르고, 매번 처음부터 읽게 하면 26문항으로`, `the ${fast} at 8 at a time is above it, and with everything read every time the server managed only 26`)
  // With long answers the price fell at every step up to 64.
  assert.ok(long.original_per_second.every((speed, step) => step === 0 || speed > long.original_per_second[step - 1]))
  // What was not measured stays next to what was.
  says(line, '줄은 모델 앞에서 생긴 것으로 보입니다', 'the queue seems to form in front of the model')
  says(line, '줄만으로 다 설명되지는 않습니다', 'the queue does not explain everything')
  says(line, '서버 프로그램 때문인지, 요청마다 새로 접속하던 우리 시험 프로그램 때문인지는 재지 않았습니다', 'We did not measure whether it comes from the server program or from our own test program, which opened a new connection for every request')
  says(line, '우리 구성에서 나온 값으로만 읽어 주세요. 구성을 바꾸면 더 쌀 수 있습니다', 'read the prices through the server as those of our setup. With another setup they may be lower')
})

test('section 4: the 11 APIs beside our model', () => {
  const best = apis[0]
  assert.equal(Math.max(...apis.map((one) => one.right)), best.right)
  says(api, `${written(right.original)}문항(${percent(right.original, asked)}%)`, `${written(right.original)} questions right, or ${percent(right.original, asked)}%`)
  const better = apis.filter((one) => one.right > right.original)
  says(api, `${apis.length}개 중 ${better.length}개가 이보다 많이, 가장 많게는 ${written(best.right)}문항(${percent(best.right, asked)}%)`, `Of the ${apis.length} APIs, ${better.length} got more, up to ${written(best.right)} (${percent(best.right, asked)}%)`)
  // One at a time and everything read: three cost less and got more right.
  const both = apis.filter((one) => one.dollars * 100 < inTurn[0] && one.right > right.original).map((one) => one.model)
  assert.deepEqual(both, ['gpt-6-luna', 'deepseek-v4-1-flash', 'llama-4-maverick'])
  says(api, `GPT-6 Luna, deepseek-v4-1-flash, llama-4-maverick까지 ${both.length}개`, `${both.length} APIs cost less and still got more right: GPT-6 Luna, deepseek-v4-1-flash and llama-4-maverick`)
  // At our best price on the server only one costs less, and the next one hardly more.
  const [nano, next] = [...apis].sort((a, b) => a.dollars - b.dollars)
  assert.deepEqual([nano.model, next.model], ['gpt-5.4-nano', 'llama-4-maverick'])
  assert.ok(nano.dollars * 100 < inTurn[2] && next.dollars * 100 > inTurn[2] && nano.right < right.original)
  says(api, `GPT-5.4-nano(${written(nano.dollars * 100, 1)}센트)뿐`, `only GPT-5.4-nano costs less (${written(nano.dollars * 100, 1)} cents)`)
  says(api, `llama-4-maverick이 ${written(next.dollars * 100, 1)}센트`, `llama-4-maverick is at ${written(next.dollars * 100, 1)} cents`)
  // Three prices, 7% under and 3% over ours: one timing cannot tell them apart, on either side.
  assert.ok(inTurn[2] - nano.dollars * 100 < 0.08 * inTurn[2])
  says(api, '이 세 값은 서로 가리기 어렵습니다', 'these three prices cannot really be told apart')
  says(api, `${percent(next.dollars * 100 - inTurn[2], inTurn[2])}% 비쌀 뿐`, `costs only ${percent(next.dollars * 100 - inTurn[2], inTurn[2])}% more than ours`)
  // No answer at all: an error came back.
  const refused = apis.map((one) => one.refused)
  says(api, `모델마다 ${Math.min(...refused)}~${Math.max(...refused)}개`, `${Math.min(...refused)} to ${Math.max(...refused)} times with each model`)
  assert.equal(facts.refused_questions.different, facts.refused_questions.right_in_our_model)
  says(api, `모두 ${facts.refused_questions.different}문항이고, 우리 모델은 이 ${facts.refused_questions.right_in_our_model}개를 모두 맞혔습니다`, `${facts.refused_questions.different} different questions, and our model got all ${facts.refused_questions.right_in_our_model} right`)
  says(api, '이 글에서는 틀린 것으로 셌고', 'count as wrong in this note')
  says(api, '체급이 맞는 시합은 아닙니다', 'this is no contest between equals')
  // The box corrects the column in our own voice and names what does not hold.
  for (const [language, start] of [['ko', '고친 내용: '], ['en', 'Correction: ']]) assert.ok(notes[language].sections[3].callout.startsWith(start), language)
  says(api, 'AI 도우미가 기록을 다시 읽고 숫자를 다시 세어 보니', 'AI assistants read the records and counted the numbers again')
})

test('section 5: more training and another seed do not catch up with the APIs', () => {
  says(training, `${written(right.before_the_training)}문항이던 것이 ${written(right.original)}문항으로`, `from ${written(right.before_the_training)} right answers before it to ${written(right.original)} after`)
  assert.ok(Math.abs(right.before_the_training_seconds - atOnce.original_seconds) < 0.2, 'the same price per question')
  const [seed, ...ways] = recipes.rows
  const net = ways.map(({ lost, won }) => won - lost)
  const most = percent(Math.max(...net), recipes.questions, 1)
  says(training, `${ways.length}가지는 ${-Math.min(...net)}개 줄어든 것부터 ${Math.max(...net)}개(${most}%포인트) 늘어난 것까지`, `The ${ways.length} other ways ended between ${-Math.min(...net)} fewer and ${Math.max(...net)} more (${most} percentage points)`)
  says(training, `${seed.lost + seed.won}문항에서 맞고 틀림이 바뀌었고, 맞힌 수는 ${seed.won - seed.lost}개 늘었습니다`, `the result of ${seed.lost + seed.won} questions and added ${seed.won - seed.lost} right answers`)
  assert.ok(net.every((value) => value < recipes.bar.questions && value <= seed.won - seed.lost))
  says(training, `2021년 문항 ${written(recipes.questions)}개`, `${written(recipes.questions)} questions from 2021`)
  says(training, `${recipes.bar.questions}문항 이상 늘고`, `at least ${recipes.bar.questions} questions`)
  // The heading: the most that any of them gained is, for as many questions, less than half of the way to the nearest API ahead.
  const ahead = Math.min(...apis.filter((one) => one.right > right.original).map((one) => one.right)) - right.original
  assert.ok((Math.max(...net, seed.won - seed.lost, ...recipes.rows.map(({ picked }) => picked[1] - picked[0])) * asked) / recipes.questions < ahead / 2)
  // The two are counted on different sets of questions, so both are told as shares too.
  says(training, `가장 가까운 것도 ${written(asked)}문항에서 ${ahead}문항(${percent(ahead, asked, 1)}%포인트) 앞서 있습니다`, `even the nearest is ${ahead} of the ${written(asked)} questions ahead (${percent(ahead, asked, 1)} percentage points)`)
  says(training, '방법마다 한 번씩만 학습했으니', 'since each was tried only once')
})

test('section 6: the day of the GPU', () => {
  const day = 24 * facts.price.gpu_hour
  const fastest = Math.max(...served.original_reused.map((row) => row.per_second))
  says(idle, `하루에 ${written(day, 2)}달러`, `comes to $${written(day, 2)}`)
  assert.equal(Math.floor(100_000 / 86400), 1)
  says(idle, `하루에 10만 문항, 1초에 한 문항 남짓이 들어와도 1,000문항의 값은 ${written(day / 100, 2)}달러`, `Even if 100,000 questions arrive that day, a little over one a second, 1,000 of them cost $${written(day / 100, 2)}`)
  says(idle, `서버에서 잰 가장 빠른 속도로 치면 이때 GPU가 일하는 시간은 하루 ${written(100_000 / fastest / 60)}분쯤`, `At the fastest speed we measured on the server, the GPU is then at work for only about ${written(100_000 / fastest / 60)} minutes`)
  says(idle, `1초에 ${written(2_000_000 / 86400)}문항씩`, `${written(2_000_000 / 86400)} every second`)
  // The same with the other list price, for a machine that can be taken back.
  assert.ok(Math.abs((24 * facts.price.gpu_hour_spot) / (luna.dollars / 1000) - 1_000_000) < 20_000)
  says(idle, `시간당 ${written(facts.price.gpu_hour_spot, 2)}달러)으로 빌리면 100만 문항쯤`, `($${written(facts.price.gpu_hour_spot, 2)} an hour), about 1 million will do`)
  says(idle, `GPT-6 Luna가 ${percent(luna.right, asked)}%, 우리 모델이 ${percent(right.original, asked)}%`, `GPT-6 Luna gets ${percent(luna.right, asked)}% right and our model ${percent(right.original, asked)}%`)
  says(idle, `서버에서 잰 가장 빠른 속도로도 ${Math.floor((fastest * 86400) / 10_000)}만 문항쯤`, `at the fastest speed we measured on the server, one GPU can take no more than about ${written(Math.floor((fastest * 86400) / 10_000) / 100, 2)} million questions a day`)
  // 100,000 questions collected and handed over at once, loading included, and the machine given back.
  const seconds = (100_000 * atOnce.original_seconds) / asked + atOnce.original_loading_seconds
  assert.equal(Math.round(seconds / 60), 10)
  says(idle, `10분쯤이면 끝나고, 바로 기계를 반납하면 ${written(day, 2)}달러가 아니라 ${written((seconds / 3600) * facts.price.gpu_hour, 2)}달러`, `you pay $${written((seconds / 3600) * facts.price.gpu_hour, 2)} instead of $${written(day, 2)}`)
  assert.equal(Math.round((10 * (asked - right.original)) / asked), 3)
  says(idle, '열에 셋 가까이는 틀리니', 'nearly three in ten of those cheap answers are wrong')
  says(idle, '기계를 빌려 켜고 프로그램을 까는 시간은 넣지 않았습니다', 'The time it takes to get a rented machine started and to install the programs is not included')
  // The answer to the title is for people who wait, so what is known of the waiting stands beside it.
  const inTime = (those) => { const shares = those.map((one) => one.in_2_s / (asked - one.refused)); return [those.length, ...[Math.min(...shares), Math.max(...shares)].map((share) => written(100 * share))] }
  const [good, others] = [true, false].map((over) => inTime(apis.filter((one) => one.right > 0.95 * asked === over)))
  says(idle, '답이 오는 시간은 조건이 달라 견주지 않았습니다', 'we did not compare how long the answers take, because the conditions differed')
  says(idle, `2초 안에 온 답은 95% 넘게 맞힌 API ${good[0]}개에서 ${good[1]}~${good[2]}%, 나머지 ${others[0]}개에서 ${others[1]}~${others[2]}%`, `with the ${good[0]} APIs that got more than 95% right, only ${good[1]} to ${good[2]}% of the answers came within the 2 seconds we had set as our mark, and with the other ${others[0]} it was ${others[1]} to ${others[2]}%`)
  // How they were timed stands where the seconds are.
  const { least, most } = facts.apis_at_once
  for (const [language, words] of [['ko', `${least}~${most}개씩 함께`], ['en', `${least} to ${most} questions under way at a time`]]) assert.ok(notes[language].evidence.find(({ id }) => id === 'apis').detail.includes(words), language)
  for (const language of ['ko', 'en']) assert.equal(notes[language].sections[5].points.length, 5)
})

test('no exam question, no option and no reason of a refusal is told', () => {
  for (const language of ['ko', 'en']) {
    const everything = JSON.stringify(notes[language])
    assert.doesNotMatch(everything, /(?:dentist|doctor|nurse|pharm)-20\d\d-\d/)
    assert.doesNotMatch(everything, /content_filter|HTTP 400|self-harm|자해|sexual/i)
  }
  // Every source in the repository of the records is cited at its one commit.
  for (const { id, href } of notes.ko.evidence) assert.ok(href.startsWith('https://github.com/hyeonsangjeon/tune-shrink-serve/blob/afe44ec63f2b1de0d8d93ecf2d2e6a5c97628f23/') || id === 'question-set', id)
})
