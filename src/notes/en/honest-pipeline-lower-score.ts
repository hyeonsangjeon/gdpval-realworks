import type { IntegrityBenchmarkRow } from '../../lib/integrityNoteBenchmark'
import type { NoteWords, Wording } from '../wording'
import type * as korean from '../ko/honest-pipeline-lower-score'
import { missingRecords } from './shared'

/**
 * "Recorded as a success, but was it really one?", in English.
 *
 * `article` is the note in `src/data/journal.ts`. The rest is
 * `../ko/honest-pipeline-lower-score.ts`, under the same names.
 * The title is in `src/data/relatedNoteLabels.ts`.
 *
 * `resolved`, `picture` and `dataSource` take the same data as their Korean
 * twins, so every number they print comes from the data.
 */
export const article: NoteWords<'honest-pipeline-lower-score', ReturnType<typeof korean.resolved>> = {
  dek: 'We gave an AI the same 220 work tasks twice, with the same settings. The number recorded as "success" dropped from 211 in March to 181 in May. But in between, we had fixed a problem in our program: it had been recording "success" even when the AI gave its own result a low score. This note explains how to read the lower number.',
  background: [
    'This project gives several AI models the 220 real work tasks that OpenAI has published (GDPval) and records the results. For each task the model writes code, and our program runs it to get the result, such as an Excel file or a document. The same model is then shown that result and gives it a score. The pass mark in this self-check is 5 out of 10.',
    'This note compares an experiment from March (exp013, report dated March 27) with one from May (exp025, report dated May 20). Both gave all 220 tasks to GPT-5.4, and their settings files have the same instructions (the prompt) and the same rules for the self-check. The numbers in this note come from the reports that our program wrote after each experiment and that we keep in our repository.',
    'We ran the experiment again with the same settings because we had fixed the program in between. In March it was still recording "success" even for results the model itself had scored below 5. We fixed this on May 17, and then ran everything once more to see how the numbers would change.',
  ],
  thesis: 'Of the 211 "successes" in March, 47 had scored below the pass mark in the self-check, while none of the 181 in May had. The recording rule had changed, and not all details of the two runs were kept. So these records alone cannot tell us whether the drop comes from the model or from the fix to our program.',
  period: 'March and May 2026',
  sections: [
    {
      label: 'The numbers',
      heading: 'Same settings, fewer successes',
    },
    {
      label: 'The recording rule',
      heading: 'Even tasks that failed the self-check counted as "successes"',
    },
    {
      label: 'The comparison',
      heading: 'The drop has more than one possible cause',
    },
    {
      label: 'Conclusion',
      heading: '"Success" in March and "success" in May mean different things',
    },
  ],
  evidence: {
    'exp013-tasks': {
      label: 'exp013 results, task by task',
      detail: 'The status and self-check score of all 220 tasks, one per line. Of the 211 lines that say "success," 47 have a score below 5. The task about academic articles is number 6.',
    },
    'exp025-tasks': {
      label: 'exp025 results, task by task',
      detail: 'The same table for May. None of the 181 lines that say "success" has a score below 5, and 22 lines say "failed the self-check" (qa_failed). The summary at the top of the report does not mention these 22. The task about academic articles is number 6 here too. From number 151 on, the table has the 70 tasks that the second session took over, so the tasks start again from the front. For 20 of them, there is no mark for a rerun (Retry), because they passed as soon as they were taken over.',
    },
    'measurement-contract': {
      label: 'Our own memo about this comparison',
      detail: 'It says that the two success rates differ, and that the recording rule also changed in between. It also says why we do not name a cause: the program, the task data, the exact version of the model and the setup of the server at the time are not on record.',
    },
    'exp013-report': {
      label: 'exp013 experiment page (March)',
      detail: 'It shows the success rate, the number of errors, the self-check scores and the result of each task. The numbers of successes and errors in this note are read from here as well. This is the report that is in the repository now, not the original from the day of the run.',
    },
    'exp025-report': {
      label: 'exp025 experiment page (May)',
      detail: 'The same details for the experiment after we fixed the program. The settings are the same as in exp013, but the versions of the program and the model at the time are not all on record.',
    },
    'qa-failed-before': {
      label: 'Before the fix: the code that let a low score count as a "success"',
      detail: 'It passes on a result below the pass mark without changing its status. You can also see the line that prints "saving as success" on the screen.',
    },
    'exp013-config': {
      label: 'exp013 settings file',
      detail: 'It has the model, the instructions, the pass mark of the self-check (min_score: 5), the time limit for running the code and the number of reruns. The value that would make the model repeat the same answers (seed) is empty.',
    },
    'pr38-merge': {
      label: 'Everything we fixed on May 17 (PR #38)',
      detail: 'It has the two fixes described in this note. It also has the record of changes (CHANGELOG) that says not to compare how many tasks "failed the self-check" before and after the fix. A third fix is in the part that reads answers from Anthropic models. It does not affect this comparison, because both experiments used only GPT-5.4 on Azure.',
    },
    'paper-task': {
      label: 'Self-check of the task about academic articles (March)',
      detail: 'The remarks the model made when it gave its own result a score of 2. They say that the document has placeholder entries instead of real articles. The full text of the task is in the public GDPval data, under a task_id that starts with f84ea6ac.',
    },
    'qa-failed-after': {
      label: 'After the fix: the code that records "failed the self-check"',
      detail: 'It changes the status of a result below the pass mark to qa_failed. That is what gets the task rerun and counted in the summary. A comment in the code says that a task that got no score at all still stays a "success" after the fix. The two experiments in this note had no such tasks.',
    },
    'exp025-config': {
      label: 'exp025 settings file',
      detail: 'You can put it side by side with the settings of exp013. Each time this site is built, a program checks that the two have the same tasks, model, instructions and run settings.',
    },
    'reasoning-dropped': {
      label: 'The code that lost the reasoning effort when it copied the settings',
      detail: 'It copies the name, the temperature and other values from the model settings, but not the reasoning effort (reasoning_effort). Both experiments ran with this code. We found and fixed the problem in July, and the record of that is in EXP027_SUBPROCESS_BRIDGE50.md.',
    },
    'exp025-reruns': {
      label: 'The code that reruns failed tasks (May 20)',
      detail: 'When an experiment moves on to a new session on the server, the tasks handed over are run once. The ones that fail are then rerun up to two more times. exp025 was split into two sessions, so tasks that failed the self-check to the very end were rerun three times each.',
    },
    'available-files-before': {
      label: 'Before the fix: the code that added the list of reference files',
      detail: "You can see the order of the steps: it first saves the model's code to a file, then adds the list (_AVAILABLE_FILES), and does not save the file again. The part that copies the reference files into place is here too.",
    },
    'available-files-after': {
      label: 'After the fix: the code that adds the list and saves again',
      detail: 'It saves the code with the list once more just before running it. That way, the code that actually runs has the list in it.',
    },
    'exp014-tasks': {
      label: 'exp014 results, task by task',
      detail: 'The status and self-check score of the same 220 tasks. We ran this experiment on March 31, once more under the same conditions. Of the 211 lines that say "success," 49 have a score below 5.',
    },
    'exp014-config': {
      label: 'exp014 settings file',
      detail: 'It differs from the settings of exp013 in the names and descriptions, the reasoning effort and the limit on how many sessions may follow. The file says "medium" for the reasoning effort, but that value did not reach the model.',
    },
    'grades-folder': {
      label: 'Folder of separate grading results',
      detail: 'It has the results of the experiments that have been graded. As of December 22, 2026, exp013 and exp025 are not among them.',
    },
  },
}

export const resolved: Wording<typeof korean.resolved> = (benchmark) => {
  const { before, after, observedGapPctPoints, successDifference, belowPassMarkBothTimes } = benchmark
  const gapPoints = Math.abs(observedGapPctPoints).toFixed(1)

  return {
    metrics: [
      { value: `${before.successRatePct.toFixed(1)}%`, label: 'Success rate in March', note: before.shortId },
      { value: `${after.successRatePct.toFixed(1)}%`, label: 'Success rate in May', note: after.shortId },
      { value: observedGapPctPoints.toFixed(1), label: 'Difference in percentage points', note: 'More than one possible cause' },
    ],
    hero: {
      alt: `Two bars that show how the ${before.totalTasks} tasks were recorded. In March, ${before.shortId} had ${before.successCount} successes, including ${before.successBelowPassMark} below 5 in the self-check, and ${before.errorCount} errors. In May, ${after.shortId} had ${after.successCount} successes, ${after.residualCount} tasks below 5 that were recorded separately as having failed the self-check, and ${after.errorCount} errors.`,
      caption: `Each bar is ${before.totalTasks} tasks. The middle part shows the tasks that the model itself scored below 5.`,
    },
    sections: {
      'integrity-observation': {
        paragraphs: [
          `In March, ${before.successCount} of the ${before.totalTasks} tasks were recorded as "success." When we ran the same settings again in May, ${after.successCount} were. Errors rose from ${before.errorCount} to ${after.errorCount}, which accounts for ${after.errorCount - before.errorCount} of the ${Math.abs(successDifference)} lost successes. The other ${after.residualCount} are recorded as "failed the self-check." In the March report, not a single task is recorded that way.`,
          'These records alone cannot tell us why there were more errors. But the code did show us why "failed the self-check" had suddenly appeared.',
        ],
      },
      'integrity-qa-failed': {
        paragraphs: [
          `Some tasks failed the self-check in March too. The original plan was to record them as "failed the self-check" and to rerun them after the first pass through all ${before.totalTasks} tasks. But the March program recorded "success" as soon as the code finished without an error and a result file came out. It did not change that record even when the score was below 5. And since these tasks were recorded as "success," they were not rerun.`,
          `Of the ${before.successCount} "successes" in March, ${before.successBelowPassMark} are tasks like this. One of them was to find and review five academic articles on AI and automation in government and sum them up in a one-page table. The model gave its own document a score of 2, pointing out that it had placeholder entries instead of real articles. It was recorded as "success" all the same.`,
          `Since the fix, tasks like this stay recorded as "failed the self-check." The task about academic articles scored 2 again in May, and this time that is how it was recorded. All ${after.residualCount} tasks recorded that way in May had been "successes" in March. Of these, ${belowPassMarkBothTimes} had scored below 5 in March as well. Their scores missed the pass mark both times. What changed was the record. The other ${after.residualCount - belowPassMarkBothTimes} had scored 5 or 6 in March.`,
        ],
      },
      'integrity-comparison': {
        paragraphs: [
          'Still, we cannot blame the new rule for the whole drop, because other things changed along with it. The settings files do not show them. In both files the tasks, the model, the instructions and the run settings are the same. Both also set the reasoning effort (how long the model thinks before it answers) to high, but because of an error in our program, that setting did not reach the model either time.',
          `First, the tasks did not get the same number of chances. In March, tasks with a low score were not rerun, but in May they were rerun up to three times. So we also cannot just subtract the ${before.successBelowPassMark} tasks below 5 from March's ${before.successCount} and compare what is left with May's ${after.successCount}.`,
          "We also fixed something else in the program at the same time. Some tasks come with reference files, such as an Excel file or a PDF. For these, our program adds a list of the file names to the top of the model's code before running it. But in March it added the list without saving the change, so the code that ran did not have it. The reference files themselves were in place. We don't know whether this fix raised or lowered the success rate, or by how much, because we have never run an experiment that changed only this.",
          `Some details of how the two experiments were run are also missing. The reports leave out ${missingRecords(benchmark.interpretation.missing_execution_identities)}. The two experiments are almost two months apart, and we had not set the model to give the same answer every time. When we ran the experiment once more under the same conditions on March 31 (exp014), many tasks came out differently from exp013. So we cannot look at the difference of ${gapPoints} percentage points and say "the model got worse" or "this is the effect of fixing the program."`,
        ],
      },
      'integrity-decision': {
        paragraphs: [
          'We leave past results as they are and do not delete them. Instead, when a recording rule changes, we note what changed and when in the record of changes to the program. We also note whether the numbers from before and after can be compared. This time we wrote that the number of tasks that "failed the self-check" before the fix should not be compared with the number after it.',
          `To come back to the question in the title: even by the model's own scoring, ${before.successBelowPassMark} of the ${before.successCount} tasks recorded as "success" in March did not pass. The others have not been confirmed as usable work either. Whether a task passed was decided by the score the model gave its own result. As of December 22, 2026, neither experiment has been graded separately, by another model with a rubric.`,
        ],
      },
    },
  }
}

/** What the picture writes on one bar. `failed` is left out when no task was recorded that way. */
const barCounts = (row: IntegrityBenchmarkRow) => ({
  success: `${row.successCount} successes`,
  failed: `${row.residualCount} failed the check`,
  errors: `${row.errorCount} errors`,
  belowPassMark: row.successBelowPassMark > 0 ? `${row.successBelowPassMark} tasks below 5` : 'Below 5',
  phoneSummary: row.successBelowPassMark > 0
    ? `${row.successCount} successes, including ${row.successBelowPassMark} below 5. ${row.errorCount} errors.`
    : `${row.successCount} successes. ${row.residualCount} below 5, so they failed the self-check. ${row.errorCount} errors.`,
})

/**
 * The desktop picture does not wrap its words. What fits: `name` 31
 * characters, `rule` 90, `failed` 19, `errors` 9, and `belowPassMark` 28 in
 * the March bar but only 13 in the May bar. `shortRule` and `phoneSummary`
 * are for the phone, which wraps.
 */
export const picture: Wording<typeof korean.picture> = ({ before, after }) => ({
  title: `How the ${before.totalTasks} tasks were recorded`,
  /** Names the two bars on a phone, where each bar opens its experiment. */
  barsLabel: 'Pages of the experiments before and after the fix',
  bars: [
    {
      name: `March · ${before.shortId} (before the fix)`,
      rule: 'A "success" if the code finishes without an error and a file comes out',
      shortRule: 'A success if a file comes out without an error',
      ...barCounts(before),
    },
    {
      name: `May · ${after.shortId} (after the fix)`,
      rule: 'A "success" only if the self-check score is also 5 or higher',
      shortRule: 'A success only if the self-check is also 5 or higher',
      ...barCounts(after),
    },
  ],
  passed: 'Self-check of 5 or higher',
  /** Without its full stop: the picture has none, and the phone adds one. */
  notComparable: 'The recording rules differ, so the two "success" counts cannot be compared directly',
})

export const dataSource: Wording<typeof korean.dataSource> = ({ rows }) => ({
  note: 'Record of this comparison (integrity-note.json)',
  codeBefore: 'The code before the fix',
  fix: 'The change that fixed both problems',
  followup: 'The cleanup that followed',
  merge: 'All of PR #38',
  experiments: rows.map((row) => `${row.shortId} · ${row.successCount} of ${row.totalTasks} succeeded · ${row.successRatePct.toFixed(1)}%`),
  explanation: 'The numbers of successes, errors and tasks below 5 are read from the two reports that are in the repository now. They do not come from the original reports of the day of the run. The charts also use the report of exp014, which ran on March 31, and the reports of the other experiments from before May 17.',
})

export const states: Wording<typeof korean.states> = {
  loading: 'Loading the data for this comparison.',
  reportsError: (reason) => `The rest of this note cannot be shown because the experiment reports did not load: ${reason}`,
  noteError: (reason) => `The rest of this note cannot be shown because the record of this comparison did not load: ${reason}`,
  missing: (ids) => `The rest of this note cannot be shown because the experiment reports have no results for ${ids}.`,
  invalid: (sources) => `The rest of this note cannot be shown because the data in ${sources} is not what we expected.`,
}
