import type * as korean from '../../ko/charts/how-far-to-trust-an-ai-grade'
import { englishCharts } from '../../charts/words'

export const charts = englishCharts<typeof korean.charts>()({
  'judge-expert-grades': {
    title: 'Only {full} of {answers} expert answers got full marks',
    description: 'Each dot is one of {answers} expert answers. Left to right is the grade that the AI grader gave that answer on {day}.',
    alt: 'A dot plot of the grades of {answers} expert answers, in steps of {step} points. Half are above {half} and half below, {high} are at {highFrom} or more, and there is {full} each at {all} and at {zero}.',
    caption: '{high} answers got {highFrom} or more. The answer at {second} lost {each} points to each of {cuts} penalties, in a rubric of {rubric} points. For {unseen} of the {lowest} lowest, the record itself shows that there was something the grader could not see, because the file would not open or our program had not shown it.',
    labels: { answers: 'Expert answers', axis: 'Grade (out of {all}, in steps of {step})', grade: 'Grade', count: 'Answers', cut: 'ZIP won\'t open', deductions: '{cuts}\u00a0penalties', film: 'Video', pictures: 'Text in pictures', drawings: 'Drawings set aside', full: 'Full marks' },
    marks: { value: '{grade} points', name: '{task}', band: '{from} to {to}' },
  },
  'judge-what-moves-a-grade': {
    title: 'With whole files to read, {moved} of {files} grades moved by over {limit} points',
    description: 'Each dot is one answer that was graded twice. Its place shows by how many points out of {perfect} the grade moved, up or down, and the number at the right is the middle value of the row. The rows fall into three groups, by what had changed between the two gradings.',
    alt: 'A dot plot in {rows} rows of {dots} pairs of gradings of {different} answers. The middle value of the moves is about {small} points when the same model grades again, and {large} points when the grader can open whole files instead of an excerpt.',
    caption: 'When the same model graded again, none of {again} answers moved by more than {limit} points. The {moved} are in the row where {mini} could open whole files instead of getting only the first {letters} characters of each; its instructions had changed too. The program had changed a little in the second and third rows, and a great deal in the fifth. Only items that the grader decided itself both times are compared, leaving out penalties and items that our program had decided without asking the AI. The sixth row compares whole grades, because there is no record of its items.',
    labels: {
      sameModel: 'The same model again', otherModel: 'Another model', otherReading: 'What it could read changed',
      sameDay: 'The same day', fourDays: '{daysFrom} to {days} days later', weeks: '{weeksFrom} to {weeksTo} weeks later', miniLarger: '{mini} → {larger}', largerSol: '{larger} → {sol}', solAstra: '{sol} → {astra}',
      excerptFiles: 'Excerpt → whole files', repaired: 'Reading tool fixed', programChanged: 'Program changed',
      slides: 'Presentation', sounds: 'ZIP with sound files', checklist: 'Desk checklist',
      still: 'Moved by less than {little}', axis: 'How far the grade moved (points out of {perfect}, doubling at every step)', change: 'What changed in between', answers: 'Answers', over: 'More than {limit}', most: 'Furthest',
    },
    marks: { value: '{value} points', name: '{from} → {to}, {task}', still: 'Hardly moved', experts: '{count} expert answers', ai: '{count} AI answers' },
  },
  'judge-page-questions': {
    title: 'Not told about the pages, the grader was off in {off} of {verdicts} verdicts',
    description: '{questions} items that ask about the number or the orientation of the pages in expert answers. In the first four columns our program had not told the grader the answer. In the last it had, and the words there are what the program had counted.',
    alt: 'A map of verdicts on {questions} items, each graded five times. Of the {verdicts} verdicts given before the grader was told, {off} differ from the last one. Of the {steady} items that got the same verdict four times, {wrong} were wrong every time.',
    caption: 'A verdict counts as off if it differs from the last column, "partly met" included; {open} missing verdict is not counted. The grader also states how sure it is: {sureRight} out of {all} on average where it was right, and {sureOff} where it was off. The pages were counted in a PDF made from the Word file. Word may count differently, and one page more or less would change the right answer for {fragile} of the {questions}. These are only the items for which our program had not passed on the answer, so this does not mean that half of all verdicts are wrong.',
    labels: {
      met: 'Met', partly: 'Partly met', notMet: 'Not met', none: 'No verdict', partlyShort: 'Partly', notMetShort: 'Not met',
      before: 'Before it was told, {before} times', beforeShort: 'Not told', after: 'Told', steady: 'The same verdict four times, {wrong} of them wrong every time', changing: 'The verdict changed', landscape: 'Landscape', question: 'Item', told: 'What the program counted',
      sourcing: 'Sourcing workflow, {two}–{three} pages', proposal: 'Battery proposal, {two}–{three} pages', mail: 'Mail about a faulty part, up to {one} page', form: 'Applicant form, {one}–{two} pages', negotiation: 'Negotiation strategy, {two}–{three} pages', coding: 'Coding rules, up to {six} pages', stage: 'Stage plot, landscape',
      scan: 'Scan of research papers, {one} page', absence: 'Rules on absence, up to {one} page', briefing: 'Budget briefing note, {one} page', report: 'Report on other suppliers, {two}–{three} pages', bank: 'Suspicious activity report, up to {four} pages',
    },
    marks: { value: '{state}', name: '{row} · {column}', time: 'grading {count}', pages: '{count} {count:page|pages}' },
  },
  'judge-word-file-set-aside': {
    title: 'With the Word file set aside, the same {hinge} items were never met',
    description: 'Each row is one grading of an answer to the desk checklist task, and each square is one of the {items} items of the rubric.',
    alt: 'A map of verdicts from {gradings} gradings of {answers} answers. In the {read} gradings that read the Word file, the {hinge} items at the right end are all met. In the {aside} that did not, none of them is.',
    caption: 'In the lower {aside} rows our program took only the PDF for the answer and set the Word file aside. The {hinge} items at the right end got all {couldRead} points in the {read} gradings that read the Word file, and {wonAside} of {couldAside} points in the other {aside}. The expert\'s answer stands in both groups, with the same files. The AI answers in the two groups are not the same ones, so the groups do not show which AI did better.',
    labels: {
      met: 'Met', partly: 'Partly met', notMet: 'Not met', checklist: '{checklist} items on the checklist or the whole', checklistShort: 'Checklist: {checklist}', word: '{word} items on the Word file', wordShort: 'Word file: {word}',
      read: '{read} gradings that read both files', aside: '{aside} gradings that read only the PDF', expert: 'Expert', grading: 'Grading', day: 'Graded on', files: 'Files read', bothFiles: 'PDF and Word', onlyPdf: 'PDF only',
    },
    marks: { value: '{state}', name: '{column} · {row}', row: '{answer}, {grade}', item: 'an item worth {points} {points:point|points}', aboutWord: 'an item on the Word file, worth {points} {points:point|points}' },
  },
  'judge-points-never-graded': {
    title: 'A grade of {best} can rest on half of the points',
    description: 'These {answers} answers, graded since {since}, got a grade although {share}% or more of the rubric\'s points never got a verdict. Each bar is the whole rubric of one answer, and the number at the right is its published grade.',
    alt: 'Bars that split the rubrics of {answers} answers into points won, points lost and points without a verdict. One answer to the spring market task has a grade of {best} although {bestOpen}% of its points have no verdict.',
    caption: 'Of the {marketAll} spring market answers, the {marketCut} with three or four files to grade are missing {marketOpen} of {marketItems} items, because they needed more looks at pictures than our program allowed at the time. The {marketWhole} with one or two files were graded whole. There is {films} more answer like these, a video, but it is left out because the grading of videos has a problem of its own.',
    labels: { won: 'Points won', lost: 'Points lost', open: 'Points without a verdict', grade: 'Grade', answer: 'Answer', day: 'Graded on', least: 'Lowest possible', expert: 'Expert', market: 'Tables for a spring market', plan: 'Plan for an underperforming employee', bass: 'Wrong notes in a bass track', saxophone: 'A saxophone out of time' },
    marks: { value: '{end} points', name: '{task}, {answer}: only {graded} of {all} points graded', points: '{all} points', row: '{task}, {answer}', grade: '{grade}', share: '{part} (%)' },
  },
  'judge-owner-twenty': {
    title: 'The first grader saw only text and gave {full} of {files} full marks for looks',
    description: 'Each row is one AI answer. The three marks on it are the scores that our first AI grader, the owner of this project and a later AI grader gave it for "overall formatting and style" (out of {most}).',
    alt: 'Three scores for the formatting of each of {files} answers. On average the grader of {may} gave {mayAverage}, the owner {ownerAverage} and the grader of {august} {augustAverage}. The grader of {may} gave {full} full marks and the owner none.',
    caption: 'In {august} the picture check looked at page one and reported to the grader for all but the {wordOnly} answers that were only Word documents. The grader still gave {tableAugust} to a table that the owner counted among the best. The {august} scores are those of {last}; an earlier grading on {before} averaged {beforeAverage}. The {files} were not drawn at random: {apart} were taken because AI scores disagreed, the rest to cover {kinds} kinds of files. The owner is one person and saw the AI scores while scoring, so these scores are another opinion, not the right answers.',
    labels: {
      may: 'AI grader, {may}', owner: 'Owner, {june}', august: 'AI grader, {august}', file: 'Answer', axis: 'Score for "overall formatting and style" (out of {most})', xlsx: 'Excel', pdf: 'PDF', docx: 'Word', pptx: 'PowerPoint',
      auditSample: 'Audit sample', tourProfit: 'Tour accounts', prepaidCosts: 'Prepaid costs', monthEnd: 'Monthly books', lawQuiz: 'Law quiz', taxForm: 'Tax return', deskChecklist: 'Desk checklist', tourSound: 'Tour sound', stagePlot: 'Stage plot', needsForm: 'Spanish form', studentReport: 'Student report',
      sourcingSteps: 'Sourcing steps', batteryProposal: 'Battery project', evaluationPlan: 'Evaluation plan', improvementPlan: 'Staff review', indicatorMail: 'Indicator mail', parentCourse: 'Parenting class', salesSlide: 'Sales strategy', stockOptions: 'Stock options', partnerPitch: 'Partner pitch',
    },
    marks: { value: '{from} → {to}', name: '{row}, owner {third}' },
  },
  'judge-how-large-a-gap': {
    title: 'With few tasks, even a large gap can be chance',
    description: 'Two versions that are equally good can still end up with different averages. In {within} of {tries} tries the gap stays within these lines, which fall as the number of tasks grows.',
    alt: 'Two lines that fall as the number of tasks grows: the gap between the averages of two equally good versions. With {start} tasks, {within} of {tries} tries stay within {gapAgain} points when only graded again and within {gapDoing} points with the work done again.',
    caption: 'The lower line comes from {again} answers that the same model graded twice, the upper one from {twice} tasks that one model did in {november} and again in {december}. All of these are tasks on which an earlier model had scored below {below}, and {missing} more was left out because no file came in {december}. The one task that went from {jumpFrom} to {jumpTo} is the one corrected above, so its jump was very likely not chance alone. Without it the {gapDoing} points for {start} tasks would be {gapWithout}, so take the upper line as a rough size only. If the two versions do different tasks, chance alone makes much larger gaps.',
    labels: { tasks: 'Tasks in your test', again: 'Only graded again', doing: 'Work done again', back: 'Back to {start}', gap: 'Gap between two averages (points)' },
    marks: { value: '{x} {x:task|tasks}', both: '{doing} points with the work done again, {again} when only graded again', says: 'With {tasks} {tasks:task|tasks}, the gap mostly stays within {again} points when only graded again, and within {doing} with the work done again.', stop: '{tasks}', chosen: 'Picked: {tasks} {tasks:task|tasks}', points: '{value} points', alt: 'With {tasks} {tasks:task|tasks}, the gap between two equally good versions mostly stays within {again} points when only graded again and within {doing} points with the work done again.' },
  },
})
