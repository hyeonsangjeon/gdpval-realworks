import type * as korean from '../../ko/charts/when-more-prompt-is-less'
import { englishCharts } from '../../charts/words'

export const charts = englishCharts<typeof korean.charts>()({
  'prompt-instruction-text': {
    title: 'What the {long} words of the long instructions say',
    description: 'Each small bar is one English word, and the three sets of instructions are shrunk to the same scale. The two requests in color, to use LibreOffice and to write a confidence number, went on to stop a number of tasks; "Reasons" below tells how.',
    alt: 'The three sets of instructions side by side as small pages, with one bar for each word. The short ones have {short} words, the long ones {long} and the revised ones {revised}. In the long ones, the two paragraphs that say to use LibreOffice have {libreoffice} words together, and the one that asks for a confidence number has {confidence} words and stands near the very end.',
    caption: 'The colored paragraphs come to {asked} words, about {share}% of the long instructions. The {short} words of the short instructions are all in the long ones too. We counted whatever stands between two spaces, so the {long} words of the long instructions include {marks} dashes and other signs. The standard guidance our program added to all three experiments is not counted.',
    labels: {
      short: 'Short', long: 'Long', revised: 'Revised', shortWords: '{short} words', longWords: '{long} words', revisedWords: '{revised} words',
      libreoffice: 'Use LibreOffice', confidence: 'Write a confidence number', inShort: 'Also in the short instructions', others: 'Other rules and checks', changed: 'The second check, revised',
      libreofficeKey: 'Use LibreOffice: {libreoffice} words', confidenceKey: 'Write a confidence number: {confidence} words', inShortKey: 'Also in the short instructions: {short} words', othersKey: 'Other rules and checks: {others} words',
      part: 'What it says', rules: 'Rules on text, pictures and files', checks: 'Checks to go through',
      pdf: 'Make PDFs with LibreOffice', image: 'Turn results into images with LibreOffice', number: 'Write a confidence number', theRules: 'Rules on text, pictures and files', theChecks: 'Five checking steps',
      files: 'Make the actual files', summary: 'Say briefly what was made', references: 'Look at the reference files first',
      characters: 'Avoid special characters and emojis', pictures: 'Keep pictures and charts large and simple', makePdf: 'Make PDFs with LibreOffice', fonts: 'Use fonts that every computer has', answer: 'Keep the answer short and hand in files', brief: 'Leave out needless words', types: 'Use common file types',
      videos: 'Check videos by looking at single frames', before: 'Always check before handing in', again: 'Fix what is wrong and start the checks again', every: 'Go through every step', writeNumber: 'Write a confidence number on the last line',
      stepOne: 'First check: turn the results into images with LibreOffice', stepTwo: 'Second check: look over the images', stepThree: 'Third check: look for cut-offs and blank pages', stepFour: 'Fourth check: compare with the request', stepFive: 'Fifth check: open the finished files', stepTwoRevised: 'Second check: check the images with a program',
    },
    marks: { value: '{words} words', name: '{page} · {paragraph}' },
  },
  'prompt-same-tasks-twice': {
    title: 'When the instructions changed, far more tasks got worse than better',
    description: 'Each dot is one task. The chart pairs up two runs and keeps only the tasks whose first try succeeded in one run and failed in the other.',
    alt: 'The tasks whose first try came out differently, as dots on two sides: got better and got worse. With the same long instructions run twice, {better} got better and {worse} got worse, which is about even. From the short to the long instructions it was {firstBetter} and {firstWorse}, in the second run {secondBetter} and {secondWorse}, and with the revised version {revisedBetter} and {revisedWorse}.',
    caption: 'The top row shows the same long instructions run twice. Even then {changed} tasks came out differently, but about as many got better ({better}) as got worse ({worse}). The comparison uses first tries, before failed tasks were rerun, and the short instructions were run only once. LibreOffice was also newly installed on the server for the revised version.',
    labels: {
      better: 'Got better', worse: 'Got worse', betterNote: 'failed → succeeded', worseNote: 'succeeded → failed',
      same: 'Nothing changed', changed: 'Changed', sameRuns: 'long → the same long', firstRuns: 'short → long (first run)', secondRuns: 'short → long (second run)', revisedRuns: 'short → revised long',
      runs: 'Two runs', failedBoth: 'First try failed both times', succeededBoth: 'First try succeeded both times',
    },
    marks: { value: '{side} ({means})', name: '{task} · {note}', pair: '{name}: {runs}' },
  },
  'prompt-pdf-tasks': {
    title: 'PDF tasks failed often when we asked for a program that was missing',
    description: 'The lines show the share of tasks that failed on the first try, for those the expert answered with a PDF and for the rest, and the numbers beside the dots count the failed tasks. The two rows at the bottom say whether the instructions asked for LibreOffice and whether the server had it, and the shaded band marks the two runs where we asked for it and it was missing.',
    alt: 'Two lines show the share of tasks that failed on the first try in four runs. Of the {pdf} tasks the expert answered with a PDF, {pdfShort}, {pdfFirst}, {pdfSecond} and {pdfRevised} failed. In the two high ones, with the long instructions, we asked for LibreOffice and the server did not have it. Of the other {rest} tasks, {restShort}, {restFirst}, {restSecond} and {restRevised} failed, which is a much smaller change.',
    caption: 'In both runs with the long instructions, about {about}% of the extra first-try failures came from these {pdf} tasks, and most of those succeeded when they were rerun. Of the other {rest}, {unknown} are tasks whose expert answer GDPval does not publish, but {alsoPdf} of them ask for a PDF in the task itself. For the last run we installed LibreOffice and also revised the instructions a little, and the errors from first tries were not kept. So we cannot say that LibreOffice caused all of the extra failures.',
    labels: {
      short: 'Short', first: 'Long, first run', second: 'Long, second run', revised: 'Revised', pdf: '{pdf} tasks the expert answered with a PDF', rest: '{rest} other tasks', asked: 'Asked for LibreOffice', installed: 'Server had LibreOffice',
      share: 'Failed on the first try', yes: 'Yes (bottom rows)', no: 'No (bottom rows)',
      runs: 'Instructions', known: 'Of the {rest}: {known} with an expert answer', unknown: 'Of the {rest}: {unknown} without one',
    },
    marks: { value: '{x}', name: '{all}', each: '{line}: {label} failed ({y})', count: '{tasks}', cell: '{tasks} ({share}%)', tasks: '{tasks}' },
  },
  'prompt-failed-tasks': {
    title: 'Most tasks stopped by the instructions failed only that once',
    description: 'Each column is one task and each of the four rows is one run. Only the {tasks} tasks that still failed at the end of at least one run are shown.',
    alt: 'The {tasks} tasks that failed for good at least once as columns, and four runs as rows. The cells of the {often} tasks that failed more than once are mostly other errors. Many of the {once} tasks that failed once were stopped by the missing LibreOffice or by the confidence number in the code, and they are different tasks in each run.',
    caption: 'Doing something the long instructions asked for stopped {stopped} tasks, and {onlyThen} of them succeeded in all three other runs. Most of the {often} tasks that failed more than once repeated other errors, such as a wrong guess at the name of an Excel column. One of the {always} that failed all four times failed because our own program cut the code short when it took it out of the answer. Failed tasks were rerun only once in the first run with the long instructions and with the revised version, and up to twice in the other runs.',
    labels: {
      short: 'Short', first: 'Long, first run', second: 'Long, second run', revised: 'Revised', often: '{often} tasks that failed more than once', once: '{once} tasks that failed once', ended: 'Succeeded in the end',
      libreoffice: 'No LibreOffice', confidence: 'Confidence number in the code', pages: 'Stopped by a page count check', what: 'Causes and tasks',
    },
    marks: { value: '{state}', name: '{column} · {row}', task: '{task} {id}' },
  },
  'prompt-confidence-number': {
    title: 'Run again, the same tasks got unrelated confidence numbers',
    description: 'These are the {pairs} tasks that succeeded, with a confidence number ({low} to {high}) in the answer, both times we ran the same long instructions. Each dot is one task: left to right is the number the model wrote in the first run, and bottom to top the one in the second.',
    alt: 'Two confidence numbers for each of {pairs} tasks, as dots. They do not gather along the dashed line, where both numbers are the same, but form a round cloud. The two numbers differ by {apart} points on average, against {random} when the tasks are paired at random.',
    caption: 'If the two numbers had been alike, the dots would gather along the dashed line. Instead they differ by {apart} points on average, and pairing the tasks at random gives {random}. The self-check scores, out of {full}, differ by {own} on average against {ownRandom} at random, so those did repeat fairly well. As of {now}, these results have not been graded, so we do not know whether the confidence number says anything about them.',
    labels: { x: 'Number in the first run', y: 'Number in the second run', same: 'Where both numbers are the same', bars: 'Number of tasks, in steps of {step} points (first run above, second at the right)', table: 'First run down, second run across' },
    marks: { value: '{x} → {y}', name: '{task}' },
  },
  'prompt-length': {
    title: 'From {month} on, similarly long instructions had about half the failures',
    description: 'Each dot is one run of the {all} tasks with {model} on our server. The instructions get longer toward the right, and the arrows lead from {before} runs to later ones with instructions of similar length.',
    alt: 'The length of the instructions and the tasks that failed on the first try in {runs} runs, as dots. In the two {before} runs with {long} words, {longFirst} and {longSecond} tasks failed. From {month} on it was between {least} and {lateMost}, however long the instructions were.',
    caption: 'With {long} words, {longFirst} and {longSecond} tasks failed on the first try; in the five runs with {later} words in late {month} and early {end}, it was {laterLeast} to {laterMost}. In between, we installed LibreOffice, allowed longer answers and had the confidence number deleted. The content of the instructions and other settings changed too, so this does not measure the effect of length alone. The standard guidance our program adds to every task is not counted; since {moved} it has held the {movedWords} words that ask for a confidence number. Five experiments that this note does not discuss are included for comparison ({packages}, and {first} to {last}), and {twice} and {last} were run twice, so each has two dots.',
    labels: {
      before: 'Five runs, {before} {firstDay} to {lastDay}', after: 'Nine runs from {from}', x: 'Length of the instructions (words)', y: 'Tasks that failed on the first try (of {all})', late: '{first}–{lastShort}', exp003: 'Short {short}', exp004: 'Long {twice}', exp005: 'Revised {edited}',
      words: 'Words', failed: 'Failed at first', atEnd: 'Failed in the end', reruns: 'Reruns allowed',
    },
    marks: { value: '{y} failed at first', name: '{task} · {day} · {x} words · {atEnd} failed in the end · up to {reruns} {reruns:rerun|reruns}' },
  },
})
