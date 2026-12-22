import { HANDOVER_COUNTS, STOPPED_RUN_FIRST_PASS_MINUTES } from '../../lib/runtimeNoteBenchmark'
import type { NoteWords, Wording } from '../wording'
import type * as korean from '../ko/360-minute-experiment'
import { hoursAndMinutes, minutesAndSeconds, monthDay } from './format'

/**
 * "Getting through 220 work tasks under a time limit", in English.
 *
 * `article` is the note in `src/data/journal.ts`. The rest is
 * `../ko/360-minute-experiment.ts`, under the same names.
 * The title is in `src/data/relatedNoteLabels.ts`.
 *
 * `resolved`, `picture` and `dataSource` take the same data as their Korean
 * twins, so every number and date they print comes from the data.
 */
export const article: NoteWords<'360-minute-experiment', ReturnType<typeof korean.resolved>> = {
  dek: 'Giving an AI 220 work tasks one after another takes hours. In May 2026, one of our experiments hit a time limit and was shut down after five and a half hours. We had to run it again from the beginning. This note explains why it could not pick up where it had left off, and how two experiments went after we fixed the problem.',
  background: [
    'This project gives several AI models the 220 real work tasks that OpenAI has published (GDPval) and records the results. For each task the model writes code, and our program runs it to get the result, such as an Excel file, a document or a video. The same model is then shown that result and gives it a score out of 10. We call this the self-check. After a first pass through all 220 tasks, the program reruns only the ones that failed. We treat a task as failed if it stopped with an error and, since May, also if its self-check score was below 5.',
    'The experiments run on our server, a machine we rent from GitHub through a service called GitHub Actions. In this note we call each rental of the server, from start to finish, a "session." A session cannot last longer than 360 minutes, or 6 hours, and within it we set a separate, shorter limit on the time for running tasks. So a long experiment needs several sessions to finish.',
    "Four experiments appear in this note, and each of them ran all 220 tasks. The two from March, exp008 and exp010, used GPT-5.2-chat. Each finished within one session, so they never hit a time limit. The one that was shut down is exp025 from May, which used GPT-5.4. In July, exp026 also used GPT-5.4, but it ran the model's code in a sandbox (an isolated workspace with the necessary tools already installed). We also gave the model guides to the tools, and added a step that writes down what a video shows before the model starts on the task.",
  ],
  thesis: 'After we made the program check the time during reruns as well, we started exp025 again from the beginning. It got through all 220 tasks, and so did the later exp026, with each session picking up where the last one had stopped. Still, 39 tasks in exp025 and 20 in exp026 did not succeed, even after several reruns.',
  period: 'March to July 2026',
  chart: {
    title: 'How the two experiments ended after the fix',
    primary: {
      label: 'Succeeded',
      unit: '', // An English count needs no unit.
    },
    secondary: {
      label: 'Did not succeed',
      unit: '', // An English count needs no unit.
    },
    caveat: 'The two experiments ran in different environments with different tools, so this chart does not show which one is better. A success is what our program recorded. It is not a grade of the result.',
  },
  sections: [
    {
      label: 'What happened',
      heading: 'An experiment was shut down after five and a half hours',
      points: [
        'After each task, the program writes the result to a file.',
        'Before the time runs out, it stops by itself and marks the tasks that are left.',
        'If any are left, it uploads the results so far to outside storage (Hugging Face) and starts the next session.',
        'The next session skips the tasks that succeeded, and runs the ones that are left and the ones that failed.',
      ],
    },
    {
      label: 'The fix',
      heading: 'The program did not check the time during reruns',
    },
    {
      label: 'Results',
      heading: 'Every task was run, but not every task succeeded',
    },
    {
      label: 'Conclusion',
      heading: 'A time limit can change the results too',
      paragraphs: [
        'This time all 220 tasks were run, so none are missing. But tasks run one at a time, in a fixed order. If we had used the results of an experiment that was shut down before the end of its first pass, all the tasks toward the end would have been missing. Fields with slower tasks might also have been missing more of their tasks than others. In exp026, tasks from the Information industry, such as video production and journalism, took 144 seconds on average, and manufacturing tasks took 79 seconds.',
        'What we can confirm here is that the four experiments got through all 220 tasks. "Success" is what our program recorded, and it does not mean that the result is good. As of December 22, 2026, none of the four has been graded separately, by another model with a rubric.',
      ],
    },
  ],
  evidence: {
    changelog: {
      label: 'Record of changes to the program (CHANGELOG)',
      detail: 'Look for the entry dated 2026-05-17. On May 20 we added to it how exp025 came to be shut down and how we fixed the timer.',
    },
    'exp025-report': {
      label: 'exp025 report',
      detail: 'Results of the experiment after we started it again from the beginning on the day of the fix. This time it ran to the end. The report shows how long it took and the status of all 220 tasks.',
    },
    'exp026-self-report': {
      label: 'Results file that exp026 published',
      detail: 'It lists 200 successes and 6 errors. It marks 105 tasks as rerun, but tasks that were handed to a new session and rerun there have no mark, so the real number is higher.',
    },
    'github-limits': {
      label: "GitHub's page on its time limits",
      detail: 'On a server that GitHub rents out, a session can last up to 6 hours. On a server of your own, it can last up to 5 days. The page says that these limits are not raised on request.',
    },
    'relay-start': {
      label: 'The change that first added carrying over (March 5)',
      detail: 'With this change the program began to stop before the time limit, upload the results so far and start the next session.',
    },
    'incident-fix': {
      label: 'The change made to prevent another shutdown (May 20)',
      detail: 'Its description has a record of that day: about 250 minutes for the first pass, 86 tasks to rerun, and the session shut down at about 330 minutes, during the 63rd. You can also see what changed in the timer and the time limit.',
    },
    'incident-workflow': {
      label: 'Settings file for the run on the day of the shutdown',
      detail: 'It has the limit of 360 minutes for one session and the limit of 330 minutes for running tasks. It also shows that the results are uploaded and the next session is started only when some tasks are marked as left (needs_relay).',
    },
    'exp026-times': {
      label: 'Times in the exp026 report',
      detail: 'The average time for each industry and the time each task took. They cover only the time in which the model writes the code and the code runs. The film task in this note is number 135.',
    },
    'gdpval-tasks': {
      label: 'The public GDPval tasks',
      detail: 'The full text of the tasks that OpenAI has published. The task_id of the film task starts with a941b6d8, and that of the shopping center task starts with 0818571f.',
    },
    'exp025-handover': {
      label: 'Record of what exp025 uploaded',
      detail: 'On May 20 it uploaded its results so far (_checkpoint) once, and then the final results. This means that it took two sessions. The file with the results so far lists 70 tasks as left.',
    },
    'exp008-report': {
      label: 'exp008 report',
      detail: 'The table at the top gives the time taken as 149 min 7 s. That is less than the limit of 360 minutes, and carrying over had not been added yet, so this experiment finished in one session.',
    },
    'exp010-report': {
      label: 'exp010 report',
      detail: 'The same table says 183 min 22 s. This experiment also finished in one session, within the 360 minutes and without handing over any results on the way.',
    },
    'exp026-handover': {
      label: 'Record of what exp026 uploaded',
      detail: 'It uploaded its results so far (_checkpoint/progress.json) seven times, and then the final results. In the first file, 100 of the 166 tasks it had tried are recorded with the error about temporary files. The last file from July 11 has 114 successes, and the one from July 13 has 194. You can also see the two-day gap between those dates.',
    },
    'relay-limit': {
      label: 'The change that fixed a sandbox error and raised the carry-over limit (July 13)',
      detail: "It fixed a permission error that kept the sandbox's temporary files from being deleted. The same change raised how many times an experiment can carry over (relay_max_runs) from 5 to 10. It also noted that a person has to start the sixth carry-over (the seventh session).",
    },
    'exp026-failures': {
      label: 'Failure analysis in the exp026 report',
      detail: 'In this part, the model sums up why some tasks did not succeed. The second paragraph says that most of the tasks that failed the self-check needed material from the internet. The remarks on each task are under QA Issues in the same report.',
    },
    'sandbox-network': {
      label: 'The setting that cuts the sandbox off from the internet',
      detail: 'This is the command that starts the sandbox. The part with "--network", "none" is what cuts off the internet.',
    },
    'grades-folder': {
      label: 'Folder of separate grading results',
      detail: 'It has the results of the experiments that have been graded. As of December 22, 2026, the four experiments in this note (exp008, exp010, exp025 and exp026) are not among them.',
    },
  },
}

/** Where the code a model wrote was run, by the report's own name for it. */
const executionPlaces: Record<string, string> = {
  subprocess: 'directly on our server',
  code_interpreter: 'in an environment managed by Azure',
  sandbox: 'in the sandbox',
}

export const resolved: Wording<typeof korean.resolved> = (benchmark) => {
  const [exp008, exp010, exp025, exp026] = benchmark.rows
  const policy = benchmark.currentPolicy
  const incident = benchmark.incident
  const jobHours = policy.job_timeout_minutes / 60
  const notSuccessful = exp026.totalTasks - exp026.successCount
  const failedSelfCheck = notSuccessful - exp026.errorCount

  return {
    metrics: [
      { value: '1 each', label: 'Sessions used by the two March experiments', note: `${exp008.shortId} ${hoursAndMinutes(exp008.duration)}, ${exp010.shortId} ${hoursAndMinutes(exp010.duration)}` },
      { value: '2', label: `Sessions used by ${exp025.shortId} in May`, note: `${hoursAndMinutes(exp025.duration)} (not counting the one that was shut down)` },
      { value: '8', label: `Sessions used by ${exp026.shortId} in July`, note: `${hoursAndMinutes(exp026.duration)} (including a two-day stop)` },
    ],
    hero: {
      alt: `A timeline of two sessions. On ${monthDay(incident.started_at)}, the session hit the limit of ${incident.policy.step_timeout_minutes} minutes for running tasks and was shut down. After the fix, a session stops by itself at ${policy.watchdog_minutes} minutes, which leaves ${policy.step_timeout_headroom_minutes} minutes until the limit of ${policy.step_timeout_minutes} minutes for running tasks. The limit for one session is ${policy.job_timeout_minutes} minutes both times.`,
      caption: `Times are counted from when the first task starts. The ${policy.job_timeout_minutes} minutes also include the setup before that, when the tools are installed.`,
    },
    chart: {
      description: `In ${exp025.shortId}, ${exp025.successCount} tasks succeeded, and in ${exp026.shortId}, ${exp026.successCount} did. Neither experiment left any task out, but both ended with tasks that had not succeeded even after several reruns.`,
      data: [`May · ${exp025.shortId}`, `July · ${exp026.shortId}`],
    },
    sections: {
      'runtime-incident': {
        paragraphs: [
          `The limit of ${jobHours} hours for one session is set by GitHub, and we cannot raise it. (A server of your own has a different limit.) So in March we changed the program: a session stops by itself before its time runs out, and the next session takes over the tasks that are left. In this note we call this "carrying over."`,
          `On ${monthDay(incident.started_at)}, nothing was carried over. ${incident.experiment_id} spent about 250 minutes on its first pass through the ${exp025.totalTasks} tasks, and then began to rerun the 86 that had failed. It was working on the 63rd of those when the session was shut down, about ${incident.approx_minute} minutes after the start. The ${jobHours} hours were not up yet. We had set a separate limit of ${incident.policy.step_timeout_minutes} minutes for running tasks, and the session hit that one first.`,
          `Carrying over takes the four steps below. That day the session was shut down before it could do step 2, so steps 3 and 4 never happened. Not even the results of the finished tasks were handed over, and in the end we ran all ${exp025.totalTasks} tasks again from the beginning.`,
        ],
      },
      'runtime-policy': {
        paragraphs: [
          `The program already had a timer that was meant to stop it at ${policy.watchdog_minutes} minutes. But it checked the time only during the first pass, never while it was rerunning failed tasks. That day the first pass ended before the ${policy.watchdog_minutes} minutes were up, and after that nothing was watching the time.`,
          `On ${monthDay(incident.fix.applied_at)} we changed two things. The program now checks the time before every task, during reruns too, and the limit for running tasks went up from ${incident.fix.step_timeout_before_minutes} to ${incident.fix.step_timeout_after_minutes} minutes. When the timer stops the program at ${policy.watchdog_minutes} minutes, ${policy.step_timeout_headroom_minutes} minutes are left to upload the results and start the next session.`,
          `We do not always get those ${policy.step_timeout_headroom_minutes} minutes. The program looks at the time only between tasks, so if it is in the middle of a long one, it stops that much later. In ${exp026.shortId}, a task to make an actor in a film shot vanish from the window of a teleportation machine took 14 minutes. Also, the ${policy.job_timeout_minutes} minutes start with the setup, when the tools are installed. If the setup takes more than ${policy.job_timeout_minutes - policy.step_timeout_minutes} minutes, the server shuts down before the ${policy.step_timeout_minutes} minutes are up.`,
        ],
      },
      'runtime-results': {
        paragraphs: [
          `On the day of the fix, we started ${exp025.shortId} again from the beginning. The first session was rerunning failed tasks when it reached ${policy.watchdog_minutes} minutes and stopped by itself. A second session took over the remaining ${HANDOVER_COUNTS.exp025LeftForSecondRun} tasks and ran to the end. The March experiments, exp008 and exp010, also got through all ${exp008.totalTasks} tasks. But they finished in one session each, before the fix, so they do not show whether the fix worked.`,
          `In July, ${exp026.shortId} needed eight sessions. The biggest obstacle was an error in the sandbox. If the temporary files could not be deleted after the code had run, the task was recorded as failed and had to be rerun. The first session got through ${HANDOVER_COUNTS.exp026FirstRun.tried} of the ${exp026.totalTasks} tasks before its time was up, and ${HANDOVER_COUNTS.exp026FirstRun.cleanupErrors} of them were recorded as failed because of this error.`,
          `An experiment could carry over automatically no more than five times. So ${exp026.shortId} stopped on July 11 after six sessions, counting the first one, without having finished. It had ${HANDOVER_COUNTS.exp026AtTheStop} successes at that point. On July 13 we fixed the error in the sandbox, raised the limit to ten and started the next session by hand. After that seventh session it had ${HANDOVER_COUNTS.exp026AfterTheFix} successes, and after the eighth it had ${exp026.successCount}. Since we also fixed the program in between, we cannot say that the increase came from the reruns alone.`,
          `Of the ${notSuccessful} tasks that never succeeded, ${exp026.errorCount} stopped with an error and ${failedSelfCheck} scored below 5 in the self-check. Going by the remarks in the report, most of those ${failedSelfCheck} needed material from the internet, as in the task of finding shopping centers on public listing sites, and the sandbox was cut off from the internet. But the model wrote those remarks too, so the reasons for the failures have not been checked separately.`,
        ],
      },
    },
  }
}

/**
 * The desktop picture does not wrap its words. What fits: `reruns` 25
 * characters, `spare` 19, each `stepLimit` 60. The phone picture wraps.
 */
export const picture: Wording<typeof korean.picture> = ({ currentPolicy, incident }) => ({
  title: 'The time limits on the day of the shutdown, and after the fix',
  stoppedRun: 'May 18 · The session that was shut down',
  fixedRun: 'After the fix on May 20',
  desktop: {
    jobLimit: `Limit for one session: ${currentPolicy.job_timeout_minutes} min`,
    stepLimitBefore: `Limit for running tasks: ${incident.policy.step_timeout_minutes} min`,
    firstPass: `First pass · about ${STOPPED_RUN_FIRST_PASS_MINUTES} min`,
    reruns: 'Rerunning failed tasks',
    stopped: `Shut down at about ${incident.approx_minute} min`,
    whyStopped: 'The time was not checked during reruns',
    stepLimitAfter: `Limit for running tasks: ${currentPolicy.step_timeout_minutes} min`,
    bothTimed: 'The time is checked in the first pass and in reruns',
    spare: `${currentPolicy.step_timeout_headroom_minutes} min to spare`,
    stopsItself: `Stops by itself at ${currentPolicy.watchdog_minutes} min`,
    afterStop: 'Uses the time left to upload the results and start the next session',
  },
  phone: {
    stopped: `About ${incident.approx_minute} min`,
    whyStopped: `It hit the limit of ${incident.policy.step_timeout_minutes} minutes for running tasks. The time was not checked while failed tasks were being rerun.`,
    limits: [
      { value: `${currentPolicy.watchdog_minutes} min`, label: 'Stops by itself' },
      { value: `${currentPolicy.step_timeout_minutes} min`, label: 'Limit for running tasks' },
      { value: `${currentPolicy.job_timeout_minutes} min`, label: 'Limit for one session' },
    ],
    afterStop: `It uses the ${currentPolicy.step_timeout_headroom_minutes} minutes left after stopping to upload the results and start the next session.`,
  },
})

export const dataSource: Wording<typeof korean.dataSource> = ({ rows, currentPolicy }) => ({
  note: 'Time limits and record of the shutdown (runtime-note.json)',
  workflowNow: 'Run settings in use now',
  stoppedRun: 'The session that was shut down',
  workflowThen: 'Run settings on that day',
  fix: 'The change that fixed the timer',
  record: 'Our record of the shutdown',
  experiments: rows.map((row) => `${row.shortId} · ${minutesAndSeconds(row.duration)} · ${executionPlaces[row.executionMode] ?? row.executionMode}`),
  explanation: `In the run settings in use now, the timer is set to ${currentPolicy.watchdog_minutes} minutes by default, and the limit for running tasks is ${currentPolicy.step_timeout_minutes} minutes. In the settings file, look for both under Step 2a (condition_a). The times above go from the start of an experiment to its end. For exp025 and exp026, which carried over from session to session, that is not the length of one session. It also includes the idle time between sessions.`,
})

export const states: Wording<typeof korean.states> = {
  loading: 'Loading the run times used in this note.',
  reportsError: (reason) => `The rest of this note cannot be shown because the experiment reports did not load: ${reason}`,
  noteError: (reason) => `The rest of this note cannot be shown because the record of run times did not load: ${reason}`,
  missing: (ids) => `The rest of this note cannot be shown because the experiment reports have no results for ${ids}.`,
  invalid: (sources) => `The rest of this note cannot be shown because the data in ${sources} is not what we expected.`,
}
