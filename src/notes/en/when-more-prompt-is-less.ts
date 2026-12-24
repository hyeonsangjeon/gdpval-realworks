import type { PromptComplexityBenchmarkRow } from '../../lib/promptComplexityBenchmark'
import type { NoteWords, Wording } from '../wording'
import type * as korean from '../ko/when-more-prompt-is-less'
import { listed } from './format'

/**
 * "Does a more detailed prompt do better on real work?", in English.
 *
 * `article` is the note in `src/data/journal.ts`. The rest is
 * `../ko/when-more-prompt-is-less.ts`, under the same names.
 * The title is in `src/data/relatedNoteLabels.ts`.
 *
 * `resolved`, `picture` and `dataSource` take the same data as their Korean
 * twins, so every number and date they print comes from the data.
 */
export const article: NoteWords<'when-more-prompt-is-less', ReturnType<typeof korean.resolved>> = {
  dek: 'We gave an AI 220 real work tasks, with long instructions telling it to check its results in five steps. We expected it to do better, but the number of failed tasks more than doubled. This note explains why, and how far the result can be trusted.',
  background: [
    "This project looks at how much of people's work AI can do. We give different models 220 work tasks from a collection called GDPval and record the results. One task asks for a daily task list for the staff of an electronics store. Another asks for a presentation of a jeans company's sales by region.",
    'This note compares three experiments we ran with GPT-5.2-chat between February 26 and 28, 2026. The tasks were the same. What differed was the instructions (the prompt) we added after each task: short ones (exp003), long ones that tell the model to check its results (exp004) and a slightly revised version of the long ones (exp005). The model writes code that makes the files, and we run that code on our server (a machine we rent from GitHub). A task counted as a success if the code finished without an error and a result file came out. We did not judge whether the content was good.',
    "The long instructions come from a paper by the researchers who made GDPval. According to the paper, graders preferred GPT-5's results to a human expert's more often when it was given these instructions. The share rose by 5 percentage points. But the authors made two other changes at the same time. They let the model fetch material from the internet, and they had it write four answers and kept the best one. We did neither.",
  ],
  thesis: "With the long instructions from the paper, 200 of the 220 tasks succeeded, down from 211. Most of the extra failures happened because the instructions asked for things that did not fit the way we run the code. The results made with the long instructions have not been graded separately, so we don't know whether they were any better.",
  period: 'February 2026',
  hero: {
    caption: 'The checks each set of instructions asks for, and how many tasks succeeded.',
  },
  sections: [
    {
      label: 'Experiment',
      heading: 'Same tasks, different instructions',
      paragraphs: [
        'The short instructions, written in English, are 108 words long. They tell the model to make the actual files, not just describe them, and to say briefly what it made.',
        "The long instructions are the short ones with the paper's text added. At 883 words, they are about eight times as long. They say that PDFs must be made with LibreOffice, an office program, and that the model must go through five checking steps before it hands anything in. For example, it has to turn the results into images and look for text that is cut off or overlaps. At the very end of its answer, it must also write a number from 0 to 100 showing how confident it is.",
        'In exp005 we changed the second step, which tells the model to look at those images. In our setup the model cannot see images, so we told it to check their size and colors with a program instead. At the same time we installed LibreOffice on the server, and cut the number of reruns for a failed task from two to one.',
      ],
    },
    {
      label: 'Results',
      heading: 'More than twice as many tasks failed',
    },
    {
      label: 'Reasons',
      heading: 'Two things caused most of the extra failures',
      paragraphs: [
        'One was a program that was not on our server. The long instructions insist that PDFs be made with LibreOffice, but our server did not have it when we ran exp004. That stopped 7 of the 20 failed tasks. All 7, including the daily task list and the jeans presentation mentioned above, had to deliver a PDF.',
        'The other was the confidence number that belongs at the end of the answer. The model wrote it inside the code, so the server read a line like "CONFIDENCE[85]" as a command and stopped. In the first run of exp004, 29 tasks still failed at the end, and 13 of them had stopped this way. In the second run it was 2 of 20.',
        'For exp005 LibreOffice was installed, and all 7 tasks that had stopped for lack of it succeeded. But this time 7 of the 21 failed tasks stopped because of the confidence number. With the short instructions, all of these tasks had succeeded: the 7 that needed LibreOffice and the 7 that stopped on the confidence number.',
        "The five checks did not work the way they do in the paper. One reason the paper gives for the better results is that the model opened them as images and looked them over. In our setup the model writes all its code at once and hands it over, and only then does the server run it. So the model has no chance to see the result and fix it. In exp005, the task of drafting a will failed because the model had written its own check into the code, one that stops the program if the number of pages is outside a set range. We told the model about the error and reran the task, and it failed again.",
        "Most of the rest were errors that had also happened with the short instructions. Most often, the model guessed the name of an Excel column wrong. The task that asks for highway map data failed all four times, and that was our program's fault, not the model's: it cut the code short when it took it out of the answer. We cannot tell whether the long instructions made these errors more common too.",
      ],
    },
    {
      label: 'Limits',
      heading: 'How far this result can be trusted',
      paragraphs: [
        "The instructions are the only thing we changed between exp003 and exp004. The model name, the program and the number of reruns were the same. So we can say that when we ran this model our way and added the paper's instructions as they were, more tasks failed.",
        'But we cannot say that long instructions are always bad. With a different model, or with the code running somewhere else, the result could be different. In exp005 the instructions, LibreOffice and the number of reruns all changed at once, so we cannot tell how much each of them mattered.',
        "We also don't know whether the results themselves got better. As of December 2026, exp003 is the only one of the three that has been graded separately, by another model with a rubric. In that experiment 211 of 220 tasks succeeded (95.9%), but the average score over all 220 tasks is 57.3%. The 9 failed tasks are included with a score of 0, and so are 14 more that could not be graded, because the grading program did not find the kind of file it was looking for. A success does not mean that the result is good.",
      ],
      callout: 'We also prepared exp001 and exp002 to make the same comparison in an environment managed by Azure. We have no results from them, so this note leaves them out.',
    },
    {
      label: 'What came next',
      heading: 'We shortened the checks instead of dropping them',
      paragraphs: [
        'In the next experiment, exp006, we cut the checks to three steps and dropped the request to turn results into images. The instructions now said clearly to write the confidence number outside the code. We also let the model write answers four times as long, so that its code would not be cut off in the middle.',
        'In exp006, 203 of 220 tasks succeeded (92.3%), but 3 still failed because the confidence number got into the code. So since early March our program has deleted that line before running the code. In exp007, which we ran after that, no task failed this way, and 209 succeeded. The confidence number itself often changed a great deal when we simply ran the same task again.',
        'None of this means that shorter instructions are always better. On March 3, exp008 used instructions of 582 words and had 215 successes, while exp009 cut them to 144 words and had 207. Each was run only once, so this difference alone does not show that the longer version is better.',
        'We would check three things before asking how long the instructions should be.',
      ],
      points: [
        'Whether the server can actually do the checks',
        'Whether anything the model is told to write could end up in the code',
        'Whether the model has a chance to fix a problem once it shows up',
      ],
      callout: "Corrections: an earlier version of this note said that the setting that installs LibreOffice was also added for exp004. When we went back to the records, we found that it was added after exp004 had finished. We also described errors with an unclosed quotation mark as the model's mistakes, but our own program had cut the code short.",
    },
  ],
  evidence: {
    'exp003-report': {
      label: 'exp003 report',
      detail: 'Results with the short instructions: whether each task succeeded, its score, and why 9 tasks failed.',
    },
    'exp004-report': {
      label: 'exp004 report',
      detail: 'Results of the second run with the long instructions. The Failure Analysis section has the IDs of the 7 tasks that stopped because LibreOffice could not be found.',
    },
    'exp003-config': {
      label: 'exp003 settings file',
      detail: 'The part marked "suffix" has the full text of the short instructions.',
    },
    'exp004-config': {
      label: 'exp004 settings file',
      detail: 'The full text of the long instructions. Line 148, which installs LibreOffice, was added after exp004 had finished.',
    },
    'paper-prompt': {
      label: 'GDPval paper, Appendix A.3',
      detail: 'The original of the long instructions we added, on page 18 of the PDF. It has the five checking steps and the request to write a confidence number on the last line.',
    },
    'exp005-config': {
      label: 'exp005 settings file',
      detail: 'The changed second step (line 94) and the setting that cut the number of reruns to 1 (line 149). The file is dated a day later than the report because it uses Korean time and the report uses UTC.',
    },
    'libreoffice-added': {
      label: 'The change that installs LibreOffice',
      detail: 'This change was made about 2 hours and 40 minutes after the second exp004 report came out. It also created the settings for exp005.',
    },
    'exp005-report': {
      label: 'exp005 report',
      detail: 'Results with the revised long instructions. The Failure Analysis section has the IDs of the 7 tasks that stopped because the confidence number was in the code.',
    },
    'exp004-first-run': {
      label: 'Report of the first exp004 run',
      detail: "The first run, with one rerun allowed. It says that 68 tasks failed on the first try and 191 succeeded in the end. This is the file as it was before the second run's report replaced it.",
    },
    'dashboard-list': {
      label: 'List of experiments on the dashboard',
      detail: "One table (Leaderboard) has each experiment's successes, success rate and self-check score (QA Score). The experiments in this note are early ones, so they are on the later pages of the table.",
    },
    'run-server': {
      label: 'Settings file for the run',
      detail: 'The settings at the time of exp004. One line says to run on a server that GitHub rents out (ubuntu-latest).',
    },
    'gdpval-tasks': {
      label: 'The public GDPval tasks',
      detail: 'The full text of all 220 tasks, with their reference files. The daily task list for the store is task 211d0093, the presentation of jeans sales is a69be28f, and the will is cd9efc18.',
    },
    'exp004-first-errors': {
      label: 'Errors of the first exp004 run',
      detail: 'The errors of the 29 tasks that still failed at the end of the first run. In 13 of them, the error is that the name CONFIDENCE cannot be found.',
    },
    'paper-effect': {
      label: 'GDPval paper, Section 3.4',
      detail: 'How much GPT-5 improved with these instructions, and what else was changed along with them. It says that the model opened its results as images to check them 97% of the time, up from 15%.',
    },
    'run-once-code': {
      label: "The part that runs the model's code once",
      detail: 'Our program at the time of exp004. It takes one answer from the model, pulls out the code and runs it as it is. The line that limits an answer to 4,000 tokens is here too.',
    },
    'step2-code': {
      label: 'The program that decides success and reruns failed tasks',
      detail: 'This part decides whether a task succeeded, by checking that the code finished without an error and that a result file came out. Line 1163 passes on the error message when a failed task is rerun.',
    },
    'code-extraction': {
      label: 'The part that takes the code out of the answer',
      detail: 'The program at the time of exp004. This part was the same in exp003 and exp005. It takes the text from where the code starts to the first ``` mark, so if the code holds the same mark, it is cut off there.',
    },
    'exp003-first-results': {
      label: 'The first result file of exp003',
      detail: 'The deliverable_text of the highway map task (854f3814) holds what was left after the code was taken out. The rest of the code goes on to the line that saves the file.',
    },
    'same-program': {
      label: 'Files that changed between exp003 and exp004',
      detail: 'A comparison of the repository at the times the two experiments ran. Apart from documentation and result files, the only change is the line that sets the reruns of exp004 to two as well.',
    },
    'grades-folder': {
      label: 'Folder of separate grading results',
      detail: 'Most file names start with the number of the experiment that was graded. Of the three experiments, only exp003 is here.',
    },
    'exp003-grade': {
      label: 'Separate grading of exp003',
      detail: 'The record of GPT-5.6 Sol grading the results of exp003 with a rubric in August 2026. The average score, 57.3%, is at the top. 197 tasks were actually graded, and the other 23 count as 0.',
    },
    'exp001-config': {
      label: 'exp001 settings file',
      detail: "Settings for an experiment that was meant to use the short instructions in Azure's environment.",
    },
    'exp002-config': {
      label: 'exp002 settings file',
      detail: 'Settings for an experiment that was meant to use the long instructions in the same environment.',
    },
    'exp006-config': {
      label: 'exp006 settings file',
      detail: 'The checks cut to three steps, and the sentence that says to write the confidence number outside the code. It also has the setting that raised the limit on an answer from 4,000 to 16,384 tokens. Tokens are the units a model counts text in.',
    },
    'exp006-report': {
      label: 'exp006 report',
      detail: 'Results with the shortened checks, and the reasons why 17 tasks failed.',
    },
    'tag-removal': {
      label: 'The change that deletes the confidence number from the code',
      detail: 'This change added a step that deletes that line before the code runs, and created exp007.',
    },
    'exp007-report': {
      label: 'exp007 report',
      detail: 'Results after our program began to delete the confidence number. It gives the reasons why 11 tasks failed, and none of them stopped because of that number.',
    },
    'exp004-first-answers': {
      label: 'Result file of the first exp004 run',
      detail: 'For 196 of the 220 tasks, the confidence number the model wrote at the end of its answer is still in deliverable_text, in the form CONFIDENCE[85].',
    },
    'exp004-second-answers': {
      label: 'Result file of the second exp004 run',
      detail: 'It has the number from the second run in the same place, so the two files can be compared task by task.',
    },
    'exp009-config': {
      label: 'exp009 settings file',
      detail: 'Settings for an experiment that only shortened the instructions of exp008. The top of the file says what was taken out.',
    },
  },
}

/**
 * The desktop picture does not wrap its words. What fits: `name` 18
 * characters, `mode` and each step 38, `success` 16, `detail` 38.
 */
export const instructions: Wording<typeof korean.instructions> = {
  exp003: {
    name: 'Short',
    mode: '108 words · no checking steps',
    mobileMode: '108 words',
    mobileChecks: 'No checks',
    steps: [
      'Make the actual files',
      'Look at the reference files first',
      'Say briefly what was made',
    ],
  },
  exp004: {
    name: 'Long',
    mode: '883 words · five checking steps',
    mobileMode: '883 words',
    mobileChecks: 'Five checks',
    steps: [
      '1 · Turn the results into images',
      '2 · Look over the images',
      '3 · Check for cut-offs, blank pages',
      '4 · Compare with the request',
      '5 · Open the finished files',
    ],
  },
  exp005: {
    name: 'Revised',
    mode: '848 words · only step 2 changed',
    mobileMode: '848 words',
    mobileChecks: 'Step 2 changed',
    steps: [
      '1 · Turn the results into images',
      '2 · Check the images with a program',
      '3 · Check for cut-offs, blank pages',
      '4 · Compare with the request',
      '5 · Open the finished files',
    ],
  },
}

const failedCount = (row: PromptComplexityBenchmarkRow) => row.totalTasks - row.successCount

export const resolved: Wording<typeof korean.resolved> = ({ rows }) => {
  const [short, long, revised] = rows

  return {
    hero: {
      alt: `What three sets of instructions asked for, and the results. ${rows.map((row) => {
        const { name, mode } = instructions[row.shortId]
        return `${name} instructions (${row.shortId}, ${mode}): ${row.successCount} of ${row.totalTasks} tasks succeeded`
      }).join('. ')}.`,
    },
    sections: {
      'prompt-complexity-results': {
        paragraphs: [
          `The success rate was ${short.successRatePct.toFixed(1)}% with the short instructions, ${long.successRatePct.toFixed(1)}% with the long ones and ${revised.successRatePct.toFixed(1)}% with the revised version. The number of failed tasks rose from ${failedCount(short)} to ${failedCount(long)}, and then to ${failedCount(revised)}.`,
          `These are the numbers after the failed tasks were rerun. Since ${revised.shortId} allowed one rerun fewer, it is fairer to compare how many tasks failed on the first try. That was ${short.retriedCount} with the short instructions, ${long.retriedCount} with the long ones and ${revised.retriedCount} with the revised version, so both long versions did worse here too.`,
          `We ran the long instructions twice, and the numbers above are from the second run. In the first run, 68 tasks failed on the first try, and 191 had succeeded after one rerun (86.8%). Both times, around 70 tasks failed on the first try. With the short instructions, which we ran once, it was ${short.retriedCount}, and a gap that wide is hard to explain by chance alone.`,
          `The scores the model gave its own results (the self-check) did not go up either. The averages, out of 10, were ${listed(rows.map((row) => row.avgQaScore.toFixed(2)))} in the same order. But only the successful tasks have this score, and it comes from nobody but the model itself, so on its own it cannot tell us how good the results are.`,
        ],
      },
    },
  }
}

export const picture: Wording<typeof korean.picture> = ({ rows }) => ({
  title: 'What the instructions asked for, and how many tasks succeeded',
  cardsLabel: 'Experiment pages, one for each set of instructions',
  cards: rows.map((row) => {
    const { name, mode, steps, mobileMode, mobileChecks } = instructions[row.shortId]
    return {
      name,
      mode,
      steps,
      success: `${row.successCount} succeeded`,
      detail: `of ${row.totalTasks} tasks`,
      phone: {
        mode: mobileMode,
        checks: mobileChecks,
        success: `${row.successCount}`,
        detail: `of ${row.totalTasks} succeeded`,
      },
    }
  }),
})

export const dataSource: Wording<typeof korean.dataSource> = ({ rows, completionDeltaPctPoints }, generatedAt) => {
  const [short, , revised] = rows
  return {
    numbers: `The number of tasks that succeeded, the number that failed on the first try, the reasons they failed and the self-check scores are read straight from this file. What the picture says about each set of instructions was copied from the settings files of the experiments. The success rate of ${revised.shortId} is ${Math.abs(completionDeltaPctPoints).toFixed(1)} percentage points lower than that of ${short.shortId} (calculated before rounding).${generatedAt ? ` This file was made on ${generatedAt} UTC.` : ''}`,
    names: `The experiment pages call the three sets of instructions ${listed(rows.map((row) => row.condition))}. Elicit is not another model or service. It is our label for experiments that added the long instructions from the GDPval paper.`,
  }
}

export const states: Wording<typeof korean.states> = {
  loading: 'Loading the results of the experiments.',
  reportsError: (reason) => `This note cannot be shown because the file with the results did not load: ${reason}`,
  missing: (ids) => `This note cannot be shown because the file with the results has no record of ${ids}.`,
  invalid: (ids) => `This note cannot be shown because the numbers for ${ids} in the file with the results do not agree with each other.`,
}
