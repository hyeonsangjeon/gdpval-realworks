import type { ExperimentGroupId, JournalSlug, JournalTermKey, TimelineEventId } from '../../data/journal'
import type { Wording } from '../wording'
import type * as korean from '../ko/shared'
import { listed, monthAndYear } from './format'

/**
 * What the pages share, the list at `/notes` and its timeline, in English.
 *
 * `page`, `recordNames` and `list` are `../ko/shared.ts` under the same names.
 * `terms`, `cards`, `groups` and `events` are `journalTerms`, `noteCards`,
 * `experimentGroups` and `timelineEvents` in `src/data/journal.ts`. The titles
 * and the category names are in `src/data/relatedNoteLabels.ts`.
 */
export const page: Wording<typeof korean.page> = {
  language: 'Language',
  toNotes: 'Back to all notes',
  toDashboard: 'Back to the dashboard',
  lightMode: 'Light mode',
  darkMode: 'Dark mode',

  notFound: 'Note not found',
  brokenCitations: (reason) => `This note cannot be shown because its text and its list of sources do not match: ${reason}`,

  /** Reads right after one experiment and after many, for 'July 2026' as for 'March to July 2026'. */
  ranIn: (period) => `Experiment dates: ${period}`,
  dates: (written, rewritten) => `Written ${written}${rewritten ? ` · rewritten ${rewritten}` : ''}`,
  readingTime: (minutes) => `${minutes} min read`,
  experimentCount: (count) => `${count} ${count === 1 ? 'experiment' : 'experiments'}`,
  repositoryCount: (count) => `Records in ${count} other public ${count === 1 ? 'repository' : 'repositories'}`,
  origin: "This note grew out of the author's writing for the Korean magazine ITDaily. The text is new, and the numbers were counted again from the records.",
  quoted: (title) => `“${title}”`,
  issue: (month) => `${monthAndYear(month)} issue`,

  beforeYouRead: 'Before you read',
  inShort: 'In short',
  experimentsHeading: 'Related experiments',
  recordsHeading: 'Where the records are',
  loading: 'Loading the note.',
  notLoaded: 'The note could not be loaded. Please reload the page.',
  chartsNotLoaded: 'The charts could not be loaded, so this is the text without them. Reload the page to try again.',
  sources: 'Sources',
  readNext: 'Read next',
  read: 'Read',

  citation: (number, source) => `Source ${number}: ${source}`,
  paragraphOf: (section, number) => `${section}, paragraph ${number}`,
  /** The text set apart at the end of a section. It has no name on the page, so its place names it. */
  addedTo: (section) => `${section}, end of section`,
  citedIn: 'Where this source is cited',
  backTo: (place, source) => `Back to ${place} (source: ${source})`,

  whereNumbersComeFrom: 'Where the numbers come from',
  allReports: 'All experiment reports (reports-index.json)',
  experimentPage: (experiment) => `${experiment} experiment page`,
  openExperimentPage: (experiment) => `Open the experiment page: ${experiment}`,
}

/** With their article ("the version of the data"): two notes set them in the middle of a sentence. */
const recordNames: Wording<typeof korean.recordNames> = {
  execution_git_sha: 'the version of the program that ran',
  input_dataset_revision: 'the version of the task data',
  azure_model_revision: 'the exact version of the model',
  runner_environment_identity: 'the setup of the server',
}

/** The missing records in one phrase, in the order the data lists them. */
export const missingRecords: Wording<typeof korean.missingRecords> = (identities) => listed(
  identities.map((identity) => (recordNames as Record<string, string>)[identity] ?? identity),
)

/** Said once on the list and once in the notes, in the same words. */
const howExperimentsGetNumbers = 'Every time we set up a new one, choosing a model, the instructions and a way to run the code, we gave it a number.'

export const list: Wording<typeof korean.list> = {
  tagline: 'What happens when we give AI real work',
  project: 'An independent project using work tasks published by OpenAI',
  heading: 'What we learned from giving AI real work',
  intro: (counts) => [
    "To find out how much of people's work AI can do, we gave several models 220 work tasks, such as organizing spreadsheets, writing reports, and editing music and video. OpenAI has published these tasks under the name GDPval. For each task the model writes code that makes the files, and we run that code to get them.",
    `Here we say what worked, what did not and what we fixed as a result, and we name our sources. There are ${counts.notes} notes, short answers to ${counts.questions} questions and a timeline of ${counts.events} events.`,
  ],
  startHere: 'If you are new here, start with this note',

  views: 'Ways to find a note',
  notesAndQuestions: 'Notes and questions',
  timeline: 'Timeline',

  noteCount: (count) => `${count} notes`,
  notesHeading: 'One topic at a time, in detail',
  topics: {
    work: { name: 'Giving AI the work', about: 'What changed when we changed the instructions, the time limit, the sound or the place where the code runs.' },
    trust: { name: 'Can the results be trusted?', about: 'What a recorded success, a self-check or a grade from an AI was really based on.' },
    cost: { name: 'What does it cost?', about: 'What the cost of giving work to an AI depends on. Mostly separate experiments, with short questions, computer tasks and questions from licensing exams for health professions. The amounts are what was used times the public list price, not what an invoice says.' },
  },
  keepInMind: 'Keep in mind',

  questionCount: (count) => `${count} questions`,
  questionsHeading: 'What we wanted to know, and what we found',
  questionsIntro: 'These are the experiments we ran from February to July 2026 (exp003 to exp027), grouped by question. The chart that comes before the questions also shows two later experiments, from September and November.',
  readingNotes: [
    {
      term: 'Experiment numbers',
      meaning: `A number such as exp003 is the name of an experiment. ${howExperimentsGetNumbers}`,
    },
    {
      term: 'Success',
      meaning: 'The code finished without an error and, where a task needs a file, a result file came out. Since May, the score the model gives its own result must also be at least 5 out of 10. In the experiments since September that ran all 220 tasks, however, the model was not asked for a score. Either way, a success does not mean that the result is good.',
    },
    {
      term: 'Where the code ran',
      meaning: "Most of the time, the model's code ran on our server (a machine we rent from GitHub). We also tried an environment managed by Azure, and a workspace we built ourselves (the sandbox).",
    },
    {
      term: 'Small differences',
      meaning: 'Most of the experiments were run only once. Even when we ran GPT-5.2-chat four times with the same setup, the success rate varied from 94.5% to 97.3%, so a gap of a few percentage points may be chance.',
    },
  ],
  experiments: (idOrRange) => idOrRange.replace('~', ' to '),
  states: {
    finding: 'We have a result',
    open: 'Not known yet',
    caution: 'Compare with care',
  },
  fullNote: 'Full note',

  eventCount: (count) => `${count} events`,
  timelineHeading: 'What we did and when, and what went wrong',
  timelineIntro: 'This is what we did while running experiments from February to July 2026, in order of date. A number such as exp003 is the name of an experiment. The word above each title says whether we ran an experiment, found a problem or decided how to do something. Experiments from August on are not in this timeline yet. Two of them, which ran all 220 tasks in September and November, are in the chart right below.',
  kinds: {
    experiment: 'Experiment',
    incident: 'Problem',
    decision: 'Decision',
  },
}

export const terms: Record<JournalTermKey, { term: string; meaning: string }> = {
  gdpval: {
    term: 'GDPval',
    meaning: 'A collection of real work tasks published by OpenAI. The public part has 220 tasks, from 44 occupations in 9 industries. Each task describes a job to do, and 125 of them come with reference files. In most tasks the AI has to produce files such as spreadsheets, documents or presentations.',
  },
  experiment: {
    term: 'Experiment number (exp003, exp026, …)',
    meaning: `The name of an experiment. ${howExperimentsGetNumbers}`,
  },
  successRate: {
    term: 'Success rate',
    meaning: 'The share of tasks that our program recorded as "success." A task is a success if its code finishes without an error and at least one result file comes out. The 35 tasks whose expert answer is not published can also count as a success without a file. Since we changed the rule on May 17, 2026, its self-check score must also be at least 5 out of 10. Under either rule, a success does not mean that the result is good.',
  },
  selfQa: {
    term: 'Self-check score (Self-QA in the code)',
    meaning: 'A score out of 10 that a model gives its own result. The model that made the result is shown it again and asked to score it. The score does not come from a person or from another model.',
  },
  sandbox: {
    term: 'Sandbox',
    meaning: "An isolated workspace we built to run the model's code. The necessary tools are installed in advance, and the internet is cut off.",
  },
}

export const cards: Record<JournalSlug, { answer: string; limit: string }> = {
  'when-more-prompt-is-less': {
    answer: 'When we added the long instructions (the prompt) from the GDPval paper, the number of failed tasks rose from 9 to 20.',
    limit: "The results made with the long instructions have not been graded separately, so we don't know whether they were any better.",
  },
  '360-minute-experiment': {
    answer: 'In May, one of our experiments hit a time limit and was shut down. After we fixed the cause, two experiments got through all 220 tasks.',
    limit: 'They got to the end, but 39 tasks in the May experiment and 20 in the July one did not succeed.',
  },
  'honest-pipeline-lower-score': {
    answer: 'When we ran an experiment again with the same settings, the number of successes fell from 211 to 181. In between, we had also made the rule for counting a success stricter.',
    limit: 'We cannot say from these numbers alone that the model got worse.',
  },
  'from-audio-to-multimodal-sandbox': {
    answer: 'We had another model listen first and write down what it heard, but the number of successful tasks did not go up.',
    limit: "Only 4 tasks come with audio files, and the results have not been graded separately, so we don't know yet whether it helped.",
  },
  'what-does-success-mean': {
    answer: 'We opened the files of two tasks ourselves. A "success" in our records was not reason enough to pass a result on to someone else.',
    limit: "We opened only two of the 220, so we don't know what the rest are like.",
  },
  'why-build-a-sandbox': {
    answer: 'Of the same 50 tasks, 30 succeeded in a workspace we built ourselves and 23 succeeded without it.',
    limit: "We mostly picked tasks that had failed before, and several things differed at once, so we don't know what made the difference.",
  },
}

export const groups: Record<ExperimentGroupId, { question: string; finding: string; caveat: string }> = {
  'prompt-strategy': {
    question: 'Do long instructions that ask for checks lead to better work?',
    finding: 'The number of successful tasks went down instead, from 211 of 220 to 200. Many tasks stopped because the instructions called for a program that was not on the server, or because the model, asked to end its answer with a number for how confident it was, wrote that number inside the code.',
    caveat: "The results made with the long instructions have not been graded separately, so we don't know whether they were any better.",
  },
  'subprocess-reliability': {
    question: 'Do fewer tasks fail when we adjust the instructions and the run settings?',
    finding: 'Fewer tasks failed each time: 17, then 11, then 5. That last one is exp008, where 215 of 220 tasks (97.7%) succeeded. The number of failures went back up to 13 in exp009, where we shortened the instructions.',
    caveat: "Each experiment changed something different and was run only once, so we don't know what helped or how much.",
  },
  'execution-mode': {
    question: "Where should we run the model's code so that more tasks succeed?",
    finding: "In Azure's environment the success rate was 99.5%, which is 1.8 percentage points higher than the 97.7% on our server. But each task took about 9.7 seconds longer on average.",
    caveat: "The two places had different rules for counting a success. If we count only the tasks that the model itself scored at 5 or higher, the order flips: 168 on our server and 147 in Azure's environment.",
  },
  'domain-perception': {
    question: 'If AI can hear and see, does it do better on music and video tasks?',
    finding: "We don't know yet. On 25 tasks such as sound recording, video editing and news writing, the number of successes did not go up. It was 25, then 24, then 23.",
    caveat: 'The last experiment, exp026, used a different model and a different rule for success from the first two. Also, only 4 of the tasks come with audio files.',
  },
  'reasoning-effort': {
    question: 'Do the results get better if the model thinks longer?',
    finding: 'These experiments cannot tell us. We set up four experiments for each of three models, GPT-5.4, GPT-5.2-chat and GPT-5.4-mini, with a different setting for how long to think in each. But the setting never reached the models, so the 10 experiments that have results all ran at the default.',
    caveat: 'The other two, exp015 and exp016, have no results. To get an answer, we would have to run the experiments again and grade the results as well.',
  },
  'integrity-boundary': {
    question: 'Does a lower success rate mean that the model got worse?',
    finding: 'We cannot say that. When we ran an experiment again with the same settings, the success rate fell from 95.9% to 82.3%. But the 211 successes in March included 47 tasks that the model itself had scored below 5, and since May we have not counted such tasks as successes.',
    caveat: 'We did not record the exact versions of the program and the model we ran, so we cannot work out how much of the drop comes from the rule.',
  },
  'sandbox-transition': {
    question: 'Do more tasks succeed in a workspace we build ourselves (the sandbox)?',
    finding: 'Of the same 50 tasks, 23 succeeded without the sandbox and 30 succeeded in it.',
    caveat: "We mostly picked tasks that had failed before, and several things differed at once, so we don't know what made the difference. Even in the sandbox, at least 105 of the 220 tasks had to be rerun, and the results have not been graded separately.",
  },
}

export const events: Record<TimelineEventId, { title: string; description: string }> = {
  'our-server-first': {
    title: 'We decided to run a comparison on our server instead of in Azure',
    description: 'We wanted to compare short instructions (the prompt) with long ones that tell the model to check its results. We had planned to do this in an environment managed by Azure (exp001, exp002), but switched to running the code directly on our server (a machine we rent from GitHub). We ran the two experiments one after the other, starting the next day. With the long instructions (exp004), 11 fewer tasks succeeded than with the short ones (exp003).',
  },
  'server-and-azure': {
    title: 'We compared our server and Azure with the same settings',
    description: "We had run exp008 on our server on March 3 and exp010 in Azure's environment on March 4, and we compared them the next day. A task took 29.4 seconds on average in exp008 and 39.1 seconds in exp010. With 219 of 220, exp010 had 4 more successes, but the two had different rules for counting a success.",
  },
  'reasoning-plan': {
    title: 'We planned 12 experiments to see whether thinking longer helps',
    description: 'For each of GPT-5.4, GPT-5.2-chat and GPT-5.4-mini, we chose four settings for how long to think (the reasoning effort). Only on July 14 did we find out that the setting had never reached the models. We have results from 10 of the experiments, but they cannot tell us whether thinking longer helps. We have none from exp015 and exp016.',
  },
  'three-silent-faults': {
    title: 'We fixed three problems that had made results wrong without any error message',
    description: 'Tasks were being recorded as "success" even when the score the model gave its own result was below the pass mark, so the success counts of earlier experiments include such tasks. We also fixed two other problems. The list of reference files that come with a task was missing from the code that ran, and answers from Anthropic models could be misread. All the experiments that had results by then had used GPT models, so the last problem had no effect.',
  },
  'run-cut-off': {
    title: 'An experiment was shut down at about 330 minutes, in the middle of reruns',
    description: 'We were rerunning the failed tasks of exp025 when it hit a time limit, and we had to run the whole experiment again from the beginning. Since March 5, our program had been able to stop before the limit and hand the rest over to a new session on the server. But it did not check the time while it was rerunning failed tasks. Two days later we made it check the time at that stage too.',
  },
  'exp025-again': {
    title: 'We ran exp025 again from the beginning with the fixed program',
    description: 'This experiment used GPT-5.4 with exactly the same settings as exp013 in March. The success rate fell from 95.9% to 82.3%. In between, we had also made the rule for counting a success stricter, so we cannot say that the model got worse.',
  },
  'sandbox-starts': {
    title: 'We started running the 220 tasks in a workspace we built ourselves (the sandbox)',
    description: 'We started exp026 with GPT-5.4, in a space with the necessary tools installed in advance. We gave each task the tool guides that fit it. We also set things up so that, before the work itself, a model that can hear would listen to the audio files, GPT-5.4 would look at the videos, and what they found would be passed on in writing.',
  },
  'exp026-ends': {
    title: 'exp026 ended with 200 of 220 tasks successful, or 90.9%',
    description: 'The experiment was so long that we ran it in several parts and reran the failed tasks each time. At least 105 tasks were rerun. Of the 20 that never succeeded, 6 stopped with an error, and in the other 14 the score the model gave its own result was below the pass mark. Over the whole experiment, this score averaged 6.24 out of 10.',
  },
  'reasoning-fix': {
    title: 'We found and fixed a setting that had never reached the model: how long it should think',
    description: 'The value (the reasoning effort) was in the settings file, but it got lost in the step that prepares the tasks. The problem went beyond the experiments planned in March. We checked the program behind every experiment that has results, from exp013 in March to exp026 in July, and the value had been lost in all 12. Whatever the settings said, the models used their default reasoning effort.',
  },
  'fifty-without-sandbox': {
    title: 'We ran 50 tasks without the sandbox to see whether it had helped',
    description: 'On the same 50 tasks, exp026 with the sandbox had 30 successes and exp027 without it had 23. Several things differed at once, so we cannot tell what made the difference. By then we had fixed the reasoning effort problem, but we used the default on purpose, to match exp026.',
  },
}
