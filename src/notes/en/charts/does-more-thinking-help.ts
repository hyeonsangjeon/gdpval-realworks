import type * as korean from '../../ko/charts/does-more-thinking-help'
import { englishCharts } from '../../charts/words'

/** The twenty questions that take several steps, as two charts name them. */
const questions = {
  weekday: 'Weekday', 'thirty-days': 'In {thirty} days', queue: 'Queue', balloon: 'Balloon', table: 'Round table', loop: 'Code loop', boxes: 'Three boxes',
  trains: 'Two trains', reverse: 'Reversed', savings: 'Savings', rectangle: 'Rectangle', apples: 'Apple trees', widgets: 'Repairs', bulb: 'Light bulb',
  discount: 'Discounts', 'and-not': 'True or false', languages: 'Languages', picnic: 'Picnic', alias: 'List length', letters: 'Letters',
} as const

export const charts = englishCharts<typeof korean.charts>()({
  'effort-every-request': {
    title: 'With no hidden thinking at all, {model} got all {questions} questions right',
    description: 'Each square is one request. The rows are questions, and the blocks are {older}, an older model, and {model} at its five settings, with {tries} tries for every question. The stronger the fill, the more hidden tokens the model used before it answered, and a cross marks a wrong answer.',
    alt: '{requests} requests as squares: {questions} questions, each asked {tries} times at each setting. {older} has {olderWrong} wrong answers. At "none," {model} is right all {each} times and uses no hidden tokens. The squares grow stronger with the setting, and the {wrong} requests that were wrong or turned away are at "low."',
    caption: '{model} missed only {wrong} requests, both of them at "low," and neither used a hidden token. The top row is a question in which we had written the wrong weekday.',
    labels: {
      hidden: 'Hidden tokens', zero: 'zero', few: '{one} to {upTo}', some: '{from} to {below}', more: '{middle} to {under}', most: '{high} or more', wrong: 'Wrong answer', refused: 'Turned away', question: 'Question',
      ...questions,
    },
    marks: { value: '{value}', name: '{row} · {column} · {state}', cell: '{hidden} hidden {hidden:token|tokens}, {seconds} s', at: '{setting}, try {attempt}' },
  },

  'effort-price-of-a-request': {
    title: 'The same answer cost up to {most} times as much as at the lowest setting',
    description: 'Each dot is one request to {model} with one of the {questions} questions that take several steps, placed by what {thousand} requests like it would cost; each step of the scale doubles the price. The number on the right is the average of that setting.',
    alt: '{requests} requests as dots, placed by price. The average for {thousand} requests is ${averageNone} at "none" and ${averageXhigh} at "xhigh," where the dots spread far to the right. The {named} dots with a name are the same question, and two of them are the most expensive of all.',
    caption: 'The {named} named dots are one question, in which we had written down the wrong weekday. Without it, the most expensive request at "xhigh" cost about {without} times as much as at "none."',
    labels: { refused: 'Turned away (no charge)', axis: 'Price of {thousand} requests (US dollars)', setting: 'Setting', asked: 'Requests charged', lowest: 'Cheapest request', highest: 'Most expensive request', average: 'Average', middle: 'Middle value', ...questions },
    marks: { value: '{value}', name: '{task}', money: '${amount}', refused: 'No charge', dot: '{question} · {setting}, try {attempt} · {hidden} hidden {hidden:token|tokens}' },
  },

  'effort-same-setting': {
    title: 'Even at xhigh, {model} thought on only {short} request with a short question',
    description: 'The height is the number of requests, out of {each}, in which the model used any hidden tokens. The circles below show whether a model takes that setting; a hollow one means it refuses.',
    alt: 'Lines for how many of {each} requests a model thought about, from "none" to "max." At "xhigh," {model} thought on {several} requests with questions that take several steps and on {short} with short questions. At "max," {sol} and {astra} thought on all {all}.',
    caption: 'With questions that take several steps, it thought on {several} requests at the same setting. {model} was tested in {spring}, the {newer} newer models in {autumn}. The height only says how often a model thought, not how good its answers were.',
    labels: { several: '{model}, several steps', short: '{model}, short questions', middle: '{middle}, short questions', sol: '{sol}, short questions', astra: '{astra}, short questions', axis: 'Requests with hidden thinking (out of {each})', setting: 'Setting' },
    marks: { value: '{x}', name: '{all}', each: '{line}: {y}' },
  },

  'effort-lost-points': {
    title: '{met} of the {lost} answers that lost a point had met our own rule',
    description: 'Each square is one answer to a short question that the grader, {grader}, gave less than {full} points out of {full}. It graded {answers} answers in all, and the ones that lost a point are sorted by whether they met the rule written in advance for each question.',
    alt: '{lost} answers that lost a point, as squares sorted by question. {met} met the rule, {weatherLost} of them summaries of the weather. Only {missed} fell short of it.',
    caption: 'All {weather} answers to the weather question say in one sentence that it is clear and that it gets to {degrees} degrees. Even so, {weatherLost} lost a point, {sentence} of them for supposedly not being one sentence.',
    labels: { met: 'Met the rule', missed: 'Fell short of the rule', weather: 'Weather in one sentence', sum: 'Sum of two numbers in one sentence', login: 'Login problem in one sentence', meeting: 'Name and date of a meeting', minutes: 'Hours into minutes', missedLogin: 'Login problem: left out that the accounts were made in the last hour', question: 'Question', result: 'Held against the rule', answers: 'Answers that lost a point' },
    marks: { value: '{points} {points:point|points}', name: '{model}{setting}, try {attempt} · {why}', setting: ' {setting}', sentence: 'reason: not one sentence', variables: 'reason: does not name a and b', other: 'another reason' },
  },

  'effort-never-arrived': {
    title: 'The setting never arrived, yet the runs differ by up to {most} tasks',
    description: 'Each dot is one run through all our real work tasks, placed by the number of tasks where the model gave its own result {pass} points or more out of {best}. The name at a dot is the setting in its file, which never reached the model because of a fault in our program.',
    alt: '{runs} runs of three models as dots, placed by the number of tasks. {model}: high {high}, medium {medium}, low {low}, and {leftOut} for the run whose file left the setting out; an earlier run of that one had {first}.',
    caption: '{model} got the same request all five times. So in runs like these, a gap of about {about} tasks is no evidence that a setting made a difference. {fewer} has only two dots because its other two experiments left no results. The points are the model\'s own, so they do not mean that the results are good.',
    labels: { high: 'high', medium: 'medium', low: 'low', 'left-out': 'left out', earlier: 'left out, earlier run', axis: 'Tasks the model gave {pass} points or more (of {tasks}; the scale starts at {from})', model: 'Model', experiment: 'Experiment', label: 'Setting in its file', passed: '{pass} points or more, by the model itself' },
    marks: { value: '{value} {value:task|tasks}', name: '{task}', when: '{id}, {day}', run: '{when} · setting in its file: {label}' },
  },

  'effort-long-thinking': {
    title: 'Most wrong answers were among those the models thought longest about',
    description: 'Each dot is a question a model got wrong, out of {questions} past questions from Korean licensing exams for health professions, placed by the hidden tokens it used before answering; each mark on the scale is four times the one before. Move the line to see how many answers you would look at again, and how many of the wrong ones are among them.',
    alt: '{wrong} wrong answers of {models} models as dots, placed by hidden tokens. With the line at {stop}, you look again at {look} of the {answered} answers of {sol} and find {found} of its {solWrong} wrong ones.',
    caption: 'In all four models, fewer than {one} answer in {hundred} was wrong below {few} hidden tokens, and {least} to {highest} in {hundred} from {many} up. Models differ in how freely they use tokens, so the counts of one cannot be compared with those of another. The dots piled up at the end of the line of {luna} are questions on which it spent all {limit} tokens we allowed for an answer on thinking, and never wrote one.',
    labels: { where: 'The line that picks what to look at again', back: 'Back to {stop}', found: 'Wrong, and you would find it', missed: 'Wrong, and you would miss it', lane: 'Wrong without a hidden token', axis: 'Hidden tokens used before answering', model: 'Model', answers: 'To look at again', all: 'All answers', wrong: 'Wrong answers', foundHead: 'Found among them' },
    marks: { says: 'You look again at every answer with {stop} or more hidden tokens.', value: '{value} hidden tokens', none: 'No hidden tokens', name: 'Wrong answer from {row}', row: '{model}, {wrong} wrong', note: 'read {look}, find {found}', question: 'Question answered wrong' },
  },
})
