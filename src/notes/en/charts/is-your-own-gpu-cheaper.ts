import type * as korean from '../../ko/charts/is-your-own-gpu-cheaper'
import { englishCharts } from '../../charts/words'

/** What the charts of the note about running a small model on a rented GPU say, in English. */
export const charts = englishCharts<typeof korean.charts>()({
  'serving-price-and-answers': {
    title: 'Even where our model is the cheapest, {better} APIs get more right',
    description: 'Every model was given the same {questions} questions. Higher means more right answers, and the price doubles from one mark of the lower axis to the next.',
    alt: 'Our model got {ours} of the {questions} questions right, and {thousand} questions cost between {low} and {high} cents, depending on how they were handed over. Of the {apis} APIs, {better} got more right; the most was {best}.',
    caption: 'Each dot is one API model, and the {ways} dots in a row are our one model, run in different ways. We counted its right answers once, in the run with everything at once; the other {others} were only timed, each with {asked} questions from {before}, and stand at the same height because it is the same model. The GPU is counted as never idle, and the API prices are the public list prices of {day}, {year}. Each API model left {refusedLow} to {refusedHigh} questions unanswered because of its content filter, which is meant to stop harmful material; they count as wrong. The models differ in size, and some may have seen these public exam questions before, so this is not a ranking of products.',
    labels: { x: 'Price of {thousand} questions (US cents)', y: 'Right answers (from {floor})', apis: 'API models', ours: 'Our model on a rented GPU', untuned: 'Our model before the extra training', all: 'All at once', single: 'One at a time', model: 'Model', right: 'Right answers (of {questions})', price: 'Price of {thousand} questions', lost: 'Only our model right', won: 'Only the API right', stopped: 'Stopped by the content filter', cut: 'Limit used up, no answer',
      way0: 'one at a time, everything read every time', way1: '{at} at a time, everything read every time', way2: '{more} at a time, everything read every time', way3: '{most} at a time, everything read every time', way4: 'one at a time, beginning read once', way5: '{at} at a time, beginning read once', way6: '{more} at a time, beginning read once', way7: '{most} at a time, beginning read once', way8: 'all at once, no server' },
    marks: { value: '{y} right, {price}', name: '{task}', ours: 'Our model, {way}', cents: '{cents}¢', dollars: '${dollars}' },
  },
  'serving-one-cent': {
    title: '{cent} cent paid for {few} questions, or for {many}',
    description: '{cent} cent rents this GPU for {seconds} seconds, and each square is one question that fits into that time, worked out from the speed we measured. The model and the GPU are the same in all four rows; what changes is how the questions were handed over.',
    alt: 'For {cent} cent, the model answered {few} questions handed over one at a time, {reuse} when the beginning they share was read only once, {eight} when they also came {at} at a time, and {many} when all {all} were handed over at once without a server.',
    caption: 'Worked out from the public list price of ${hour} an hour. The GPU is counted as never idle, and the time it takes to load the model is left out. The first three rows were measured only once each, with {asked} questions from {before}. The last row is {all} questions from {from} to {to}, timed {timed} times with models of the same size, and always took {fast} to {slow} seconds.',
    labels: { how: 'How the questions were handed over', answered: 'Questions answered for {cent} cent', one: 'One at a time', reuse: '+ shared beginning read once', eight: '+ {at} at a time', batch: 'All {all} at once, no server' },
    marks: { value: '{count} questions', name: '{grid}', end: '{count}' },
  },
  'serving-same-questions-again': {
    title: 'Ask the same questions again, and a slow model looks fast',
    description: 'Milliseconds until the first word, with questions sent one at a time (the middle value: half took longer, half less). From left to right: nothing stored, only the beginning that all questions share, and the whole question, because it had been sent before.',
    alt: 'Until the first word, the compressed copy took {nothing} milliseconds with nothing stored, {shared} with the shared beginning stored and {all} with the whole question stored. The model in its original size took {nothingBig}, {sharedBig} and {allBig}.',
    caption: 'Our first measurement, on {wrong}, sent the same {asked} questions again at every step, so from its second step on, what it measured was the state on the far right. With new questions, on {right}, the first word of the compressed copy took {times} times as long as that of the original even when the shared beginning was stored. The records of that first measurement are not in the public repository, so the values on the far right come from a run with long answers on the same day.',
    labels: { stored: 'What was stored', nothing: 'Nothing', shared: 'Shared beginning', all: 'Whole question (sent before)', original: 'Original size', compressed: 'Compressed copy', y: 'Until the first word (milliseconds)' },
    marks: { each: '{line}:\u00a0{label}\u00a0ms' },
  },
  'serving-in-time': {
    title: 'Past {at} at a time: no cheaper, only more late answers',
    description: 'Each square is one question sent to the server. Every row had {asked} of them, and only the number sent at a time changes: {first}, {at}, {more} or {most}.',
    alt: 'All {asked} answers came in time when questions were sent one at a time or {at} at a time, {inTimeMore} at {more} at a time, and none at {most}. The price of {thousand} questions was {one} cents one at a time, {cheap} at {at}, {mid} at {more} and {dear} at {most}.',
    caption: 'In time means that the first word came within {first} second and the whole answer within {whole}, a mark we had set before measuring. Each row was measured only once, so we cannot tell whether {at} at a time is really cheaper than {more}. The program that sent the questions ran on the same machine as the server, so time spent on the internet is not included. Which questions were late is not on record, only how many, so the squares stand sorted.',
    labels: { met: 'Answer in time', late: 'Late answer', at: 'Sent at a time', reuse: 'Beginning read', price: 'Price of {thousand} questions (cents)', middle: 'Middle value (seconds)', slowest: '{ninetynine} of {hundred} came within (seconds)', on: 'once', off: 'every time' },
    marks: { at: '{count} at a time', end: '{cents}¢ for {per}', name: 'Sent {grid}' },
  },
  'serving-line-at-the-door': {
    title: 'With almost nothing left to read, {most} questions still had to queue',
    description: 'In this run the whole questions were already stored, so the models had almost nothing new to read. The lines show how many seconds the questions near the end of the queue waited for their first word ({ninetynine} of {of} had it within that time), by how many were sent at a time.',
    alt: 'With {most} questions sent at a time, {ninetynine} of {of} had their first word within {big} seconds with the original model and within {small} with the compressed copy.',
    caption: 'If the queue came from a slow model, it would have to be longer for the compressed copy, yet the two lines are almost the same. This is the time of a question near the end of the queue; the middle value is shorter, at {most} at a time {middle} seconds for the original model and {middleSmall} for the compressed copy. The answers in this run, on {day}, were long, and each condition was measured once with {asked} questions.',
    labels: { x: 'Questions sent at a time', y: 'Until the first word (seconds)', original: 'Original size', compressed: 'Compressed copy', middle: 'Original size, middle value', middleSmall: 'Compressed copy, middle value' },
    marks: { stop: '{x} at a time', each: '{line}:\u00a0{y}\u00a0s' },
  },
  'serving-only-the-seed': {
    title: 'Changing only the seed changed the result of {seedAll} of {questions} questions',
    description: 'Only questions whose result changed against our present model are drawn, one dot for each. In the top row only the seed changed; in the six rows below, the way of training changed.',
    alt: 'When only the seed changed, {seedLost} questions went from right to wrong and {seedWon} from wrong to right. With the {recipes} ways of training, the result of {least} to {most} questions changed, and none gained the {bar} questions that the bar asked for.',
    caption: 'What is drawn is the end of each training. The rule we had set picks the best moment of each run instead (the earlier one if two are close) and asks for a gain of at least {bar} questions ({points} percentage points). By that rule the seed alone gained {seedPicked}, and the {recipes} ways ended between {pickedLow} fewer and {pickedHigh} more. None reached the bar, so we did not measure them on the questions from {later} to {last}. Our present model was trained in the same way as the one in the charts above, but with another program.',
    labels: { changed: 'What changed', lost: 'Newly wrong', lostNote: 'right → wrong', won: 'Newly right', wonNote: 'wrong → right', net: 'Net change', s0: 'Only the seed', s1: 'Four rounds instead of two', s2: 'Four rounds, options shuffled', s3: 'Shuffled, smaller steps', s4: 'Shuffled, larger steps', s5: 'Shuffled, more of the smaller exams', s8: 'Also trained on its own explanations' },
    marks: { net: 'net {net}' },
  },
  'serving-idle-hours': {
    title: 'At about {each} question a second, {cheaper} of {apis} APIs still cost less than the GPU',
    description: 'This is a calculation, not a measurement. Change the number of questions a day, and the price of a GPU that stays on all day (dashed line) moves; the APIs to the left of the line are cheaper.',
    alt: 'At about {each} question a second, {cheaper} of the {apis} APIs are cheaper than a GPU that stays on all day.',
    caption: 'A GPU that stays on costs ${day} a day (${hour} an hour); only that is divided here by the questions of the day, without storage or the people who run it. We assumed that questions come in evenly around the clock, and worked out its busy time from the fastest speed we measured on the server ({perSecond} questions a second). The scale ends at the most one GPU can take in a day at that speed. We measured it for only {seconds} seconds, with {asked} questions, so we cannot tell whether it would hold all day.',
    labels: { volume: 'Questions a day', back: 'Back to where it was', gpu: 'Our model, GPU on all day', cheaper: 'APIs cheaper than the GPU', dearer: 'APIs that cost more', axis: 'Price of {thousand} questions, ten times more at each line. Last column: right answers out of {questions}', model: 'Model', right: 'Right answers (of {questions})', price: 'Price of {thousand} questions', even: 'Questions a day at which the prices meet' },
    marks: { few: '{count} questions', many: '{count} questions', beyond: '{count} (too many for one GPU)', says: 'At {questions} a day the GPU works {busy}, and {per} questions cost {price}.', always: 'all day', hours: '{hours} h {minutes} min a day', minutes: '{minutes} minutes a day', under: 'less than {minutes} minute a day', cents: '{cents}¢', dollars: '${dollars}', alt: 'At {questions} a day, {per} questions cost {price} on a GPU that stays on all day, and {cheaper} {cheaper:API is|APIs are} cheaper.' },
  },
})
