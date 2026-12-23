import { AUDIO_TASK_COUNT, AUDIO_TASK_SCORES, PASSING_SCORE, VIDEO_TASK_COUNT } from '../../lib/perceptionNoteBenchmark'
import type { NoteWords, Wording } from '../wording'
import type * as korean from '../ko/from-audio-to-multimodal-sandbox'
import { listed } from './format'
import { missingRecords } from './shared'

/**
 * "When the AI could not hear the audio files", in English.
 *
 * `article` is the note in `src/data/journal.ts`. The rest is
 * `../ko/from-audio-to-multimodal-sandbox.ts`, under the same names.
 * The title is in `src/data/relatedNoteLabels.ts`.
 *
 * `resolved` and `picture` take the same data as their Korean twins, so every
 * number and date they print comes from the data.
 */
export const article: NoteWords<'from-audio-to-multimodal-sandbox', ReturnType<typeof korean.resolved>> = {
  dek: 'We gave an AI the job of fixing sound recordings, but it could not hear them. So we had another model listen first and write down what it heard, and later we added a similar step for video. This note covers what changed over three experiments, and why we still cannot say that hearing made the work better.',
  background: [
    'GDPval RealWorks is a project that gives AI 220 real work tasks published by OpenAI and records the process and the results. This note looks at 25 of those tasks, the ones listed under the Information industry, such as sound recording, video editing and news writing. In one of them, the job is to fix wrong notes in the bass guitar part of a demo song and mix the part back in with the other instruments.',
    'The models we used read written instructions and write Python code that makes the result files. When a task comes with an audio file, they can use code to measure how long or how loud it is, but they cannot listen to it. We ran several experiments to see what we could add so that a model could handle tasks like these. This note covers three of them, from March and July 2026.',
    'In exp011, on March 5, we installed tools for working with sound, video and documents. In exp012, on March 8, we added a second model that can hear, to listen first and write down what it heard. We call it the listening model. In exp026, on July 10, we added a similar step for video, and also changed the model that does the work from GPT-5.2-chat to GPT-5.4. We ran only these 25 tasks in exp012. In exp011 and exp026 we ran all 220, and here we look only at the same 25.',
  ],
  thesis: 'In the first two experiments in this note, the 4 tasks that come with audio files were all recorded as "success," both without the listening model and with it. But we did not record whether that model was actually used, and the results have not been graded separately, so we cannot tell whether hearing helped.',
  period: 'March and July 2026',
  hero: {
    caption: 'The number of successes went down a little each time, but every task that did not succeed was one without an audio or video file.',
  },
  sections: [
    {
      label: 'First experiment',
      heading: 'We gave the model tools to open the files, but it still could not hear them',
    },
    {
      label: 'Second experiment',
      heading: 'We had another model listen first and write down what it heard',
    },
    {
      label: 'Third experiment',
      heading: 'We added video, and changed other things at the same time',
    },
    {
      label: 'Results',
    },
    {
      label: 'Since then',
      heading: 'We now record for each task whether the listening model was used',
    },
  ],
  evidence: {
    'audio-tasks': {
      label: 'List of the reference files that come with each task',
      detail: 'A file that lists the reference files of all 220 public tasks. Going by reference_file_extensions, 4 of the 25 tasks in the Information industry have audio files (.wav, .mp3) and 1 has video files (.mp4). The videos for the promotional video task are inside a compressed file (.zip), so we did not count them as video files.',
    },
    'exp011-report': {
      label: 'exp011 report',
      detail: 'Results of running all 220 tasks. A table near the top has the number of successes, the self-check score and the time for the 25 tasks in the Information industry. Further down are the status of each task and the problems that were noted. There is no separate grade.',
    },
    'exp012-report': {
      label: 'exp012 report',
      detail: 'Results of running only the 25 tasks in the Information industry, with the status and score of each task and the reason why one failed. There is no separate grade. The report is dated in universal time (UTC), so it says March 8. In Korea it was already the early morning of March 9.',
    },
    'perception-contract': {
      label: 'What is known about the three experiments, and what is not',
      detail: 'A file we put together to write this note. It marks two things as unknown: how often the listening model was actually used, and the quality of the results as graded separately. It also says that we cannot name the cause of the different numbers, and lists the four things we did not record when we ran the experiments.',
    },
    'exp011-config': {
      label: 'exp011 settings file',
      detail: 'It says that the aim was to see whether tasks that ended in errors would do better if we installed tools and told the model about them, and it lists those tools. The error with 24-bit WAV files is given as an example. There is no listening step. The pass mark of the self-check, 5, is here too.',
    },
    'file-preview': {
      label: 'The code that describes files to the model',
      detail: 'This part pulls the text out of Excel, Word and PDF files. For an audio file, it gives only the name and the size, and adds the words "preview not supported."',
    },
    'success-rule': {
      label: 'The change that corrected the rule for a "success"',
      detail: 'A code change made on May 17, 2026. The part in step2_run_inference.py shows that a task below the pass mark of the self-check, which used to be saved as a success, is now recorded as qa_failed (failed the self-check). A comment explains that this is also what brings the task up for a rerun.',
    },
    'self-check-view': {
      label: 'What the model sees in the self-check',
      detail: 'The code that shows the model its own result again. It describes the result files with the code listed above ("The code that describes files to the model"), so an audio file shows up only as a name and a size. The code in March did the same.',
    },
    'exp012-config': {
      label: 'exp012 settings file',
      detail: 'Settings that send the audio files of a task, if it has any, to gpt-audio-1.5, and put the answer in front of the instructions. It also says that the experiment was made to compare with exp011. The notes at the top mention 17 tasks in which sound matters, but do not explain what was counted. The file is dated March 9, one day off the date of the report.',
    },
    'audio-history': {
      label: 'The change that first added the listening step',
      detail: 'A code change made in the early morning of March 9, 2026, Korean time. We ran exp012 after it went in. It brought in the code that uses the listening model together with the exp012 settings file. It also explains that if the listening model runs into an error, its answer is left empty and the run continues.',
    },
    'exp027-record': {
      label: 'Record of each task in exp027',
      detail: 'The record of another experiment, run on July 14 with 50 tasks. For each task it has the original text of the task (instruction), and the number of characters in the answers from the models that listened or looked (preprocessors). An answer came back for all 4 tasks with audio files.',
    },
    'kept-files': {
      label: 'The change that fixed which result files our program keeps',
      detail: 'A code change made at midnight on March 6, 2026, Korean time. It explains that the program used to keep only 12 kinds of files and silently dropped others, such as .wav and .mp4. We started exp011 about 5 minutes after it went in. Its report says March 5 because it is dated in universal time (UTC).',
    },
    'memory-limit': {
      label: "The change that gave the model's code more memory",
      detail: 'A code change made in the evening of March 5, 2026, Korean time, a few hours before exp011. The part in subprocess_runner.py raises the limit from a fixed 2 GB to 5 GB.',
    },
    'exp026-config': {
      label: 'exp026 settings file',
      detail: 'One file sets the model (GPT-5.4), the steps that analyze sound and video, the number of frames taken from a video, the tool guides (Skills) and the sandbox. It also sets how long the model thinks before it answers (the reasoning effort) to "low," but this value never reached the model.',
    },
    'sandbox-history': {
      label: 'The change that added the sandbox and the analysis of video',
      detail: 'A code change made on July 7, 2026. It shows the sandbox, the tool guides and the step that looks at video all coming in at once.',
    },
    'docker-history': {
      label: 'The change that made the sandbox a requirement',
      detail: 'A code change made on July 9, 2026. It changed the settings so that exp026 could not run outside the sandbox without anyone noticing.',
    },
    'exp026-runner': {
      label: 'What happens when the sandbox is not available',
      detail: 'If Docker or the sandbox image is missing, this code ends the task with an error (backend_unavailable) and does not switch to the old way of running code. This keeps results from outside the sandbox out of exp026.',
    },
    'exp026-report': {
      label: 'exp026 report',
      detail: 'Results of running 220 tasks in the sandbox. It has the number of successes, the score and the time for the 25 tasks in the Information industry, and a table further down has the status of each task. All the scores come from the model itself, and the report was made before any separate grading.',
    },
    'exp026-failure': {
      label: 'Why a video task stopped in exp026',
      detail: 'The part of the report that analyzes failures. It says that one of the commercials stopped because the wrong kind of value was passed to MoviePy, the video editing tool.',
    },
    'server-guidance': {
      label: 'The standard guidance for every task on our server',
      detail: 'The guidance as it was in exp011. Line 43 says not to use tools that make video ("Do NOT use matplotlib.animation, ffmpeg, or any video/GIF encoding"). In exp012 it was the same, and the guidance of exp026, which ran in the sandbox, does not say this.',
    },
    'latency-clock': {
      label: 'Where the clock starts',
      detail: 'The code that starts the clock only after the steps that analyze sound and video have finished.',
    },
    'listening-record': {
      label: 'The change that began recording the listening step for each task',
      detail: 'A code change made on July 14, 2026. Since then, the program has recorded for each task whether it went through the step that listens or looks, and how many characters the answer had. A document added in the same change, EXP027_SUBPROCESS_BRIDGE50.md, explains that the reasoning effort set in exp026 never reached the model.',
    },
    'listening-test': {
      label: 'The test that played sounds to the listening model and asked about them',
      detail: 'A folder with the record of a test on December 22, 2026. README.md says what was asked and what came out. For each sound, report.json has the real length and loudness, the name the model gave and when it said the sound ended.',
    },
    'grades-today': {
      label: 'List of grading files on December 22, 2026',
      detail: 'The folder of grading results on that day. It has no file that grades the three experiments in this note, and none that grades a comparison with and without the listening step.',
    },
  },
}

const formatSeconds = (milliseconds: number) => `${(milliseconds / 1000).toFixed(1)} seconds`
const formatModel = (model: string) => model.replace(/^gpt/, 'GPT')

export const resolved: Wording<typeof korean.resolved> = (benchmark) => {
  const { exp011, exp012, exp026, architecture, interpretation } = benchmark
  const exp012Audio = architecture.exp012.preprocessors[0]
  const exp026Video = architecture.exp026.preprocessors[1]
  const total = exp011.information.total

  return {
    metrics: [
      { value: `${AUDIO_TASK_COUNT}`, label: 'Tasks with audio files', note: 'The listening model can be used' },
      { value: `${VIDEO_TASK_COUNT}`, label: 'Task with video files', note: 'The video step can be used' },
      { value: `${total - AUDIO_TASK_COUNT - VIDEO_TASK_COUNT}`, label: 'Tasks with neither', note: 'Nothing to hear or see' },
    ],
    hero: {
      alt: `Three experiments side by side. In ${exp011.shortId} the model was only told about tools, and ${exp011.information.success} out of ${total} tasks in the Information industry succeeded. In ${exp012.shortId} a model that can hear was added, and ${exp012.information.success} succeeded. In ${exp026.shortId} there were steps for both sound and video, but the model and the way its code is run changed as well, and ${exp026.information.success} succeeded.`,
    },
    sections: {
      'perception-baseline': {
        paragraphs: [
          `In ${exp011.shortId} we wanted to see whether telling the model which tools it could use would help with tasks that used to end in an error. One such error was failing to open high-quality recordings (24-bit WAV files). So we installed a range of tools on our server (a machine we rent from GitHub), where the code runs, and listed them in the instructions (the prompt) along with how to use them.`,
          'That still did not let the model hear anything. Our program pulls the text out of Excel and Word files and shows it to the model, but for an audio file it gives only the name and the size.',
          `Even so, ${exp011.information.success} out of ${total} tasks in the Information industry were recorded as "success." At that time, a task counted as a success as long as its code finished without an error and at least one file came out. The program did not check whether it was the kind of file the task asked for. In the self-check, where the model scores its own result, an audio file also showed up only as a name and a size. So this number does not tell us whether the finished sound was right.`,
        ],
      },
      'perception-audio': {
        paragraphs: [
          `In ${exp012.shortId} we added ${exp012Audio.deployment}, a model that can hear. When a task comes with audio files, this model gets the task and the audio first, and writes down what it hears. ${formatModel(exp012.model)}, the model that does the work, then reads that text along with its instructions. To see whether hearing helps, we kept the model that does the work, and the way its code is run, the same as in ${exp011.shortId}.`,
          `There are ${AUDIO_TASK_COUNT} tasks with audio files. In these tasks the model has to make a new instrumental track to go with a drum recording, move an out-of-sync saxophone recording back into place and mix it again, fix wrong notes in a bass guitar part, or edit a promotional video for a computer graphics studio in time with music. All of them were a "success" in both ${exp011.shortId} and ${exp012.shortId}, and each got the same self-check score both times: ${listed(AUDIO_TASK_SCORES.map(String))}, in that order.`,
          'We cannot conclude from this that hearing is of no use. The model that does the self-check cannot hear, so even if the sound in a result got better, the score would hardly show it. We also don\'t know whether the listening model really answered. If it ran into an error, the program was set to continue without it, and we did not record for each task whether the model was used or whether an answer came back. On top of that, each experiment was run only once.',
          `So why did the scores go up in ${exp011.shortId}? Installing the tools was not the only change. Until then, the program on our server had silently thrown away the audio and video files the model made, and we fixed that just before we ran ${exp011.shortId}. We also raised the limit on the memory the model's code could use from 2 GB to 5 GB. So we cannot tell whether the audio tasks scored higher because of the tools, because the files the model made were finally kept, or because there was more memory.`,
        ],
      },
      'perception-sandbox': {
        paragraphs: [
          `In ${exp026.shortId} we also added a step that looks at video. Our program takes ${exp026Video.frames_per_video} still frames from each video, and at most ${exp026Video.max_total_frames} for one task, and shows them to the model that will do the work. Before it starts, that model writes down what it sees. This step could be used in ${VIDEO_TASK_COUNT} task, the one that comes with video files.`,
          `Other things changed as well. We switched the model that does the work to ${formatModel(exp026.model)}, and gave each task up to ${architecture.exp026.max_skills} tool guides that fit it (called Skills). We also ran the code in the sandbox instead of on our server. When so many things change at once, we cannot tell which of them is behind a different result.`,
        ],
      },
      'perception-results': {
        heading: `Why ${listed(benchmark.rows.map((row) => `${row.information.success}`))} successes cannot be compared directly`,
        paragraphs: [
          `On the ${total} tasks in the Information industry, the success rate was ${exp011.information.successRatePct.toFixed(1)}% in ${exp011.shortId}, ${exp012.information.successRatePct.toFixed(1)}% in ${exp012.shortId} and ${exp026.information.successRatePct.toFixed(1)}% in ${exp026.shortId}. It looks as if the model did worse the more it could hear and see. But every task that did not succeed asked for a 15- or 30-second commercial. Those tasks come with no audio or video files, so the steps that listen and look had nothing to do there.`,
          'Two of these failures were errors in MoviePy, a video editing tool. The other was a result that failed the self-check with a score of 4. The steps for listening and looking were no guarantee that the tools for making video would work.',
          `The rule for a "success" changed along the way as well. In March, a task stayed a success even if its self-check score was below the pass mark of ${PASSING_SCORE}. In the promotional video task, the model handed in only planning documents and no video, and got a ${AUDIO_TASK_SCORES[3]}, but it was still a success in both ${exp011.shortId} and ${exp012.shortId}. The missing video may be our doing: we had installed the tools, but the standard guidance our program adds to every task still said not to make any video. Since May 17, tasks like this have been recorded as "failed the self-check" and rerun.`,
          `On these ${total} tasks, the average time for one task was ${formatSeconds(exp011.information.avgLatencyMs)} in the first experiment, ${formatSeconds(exp012.information.avgLatencyMs)} in the second and ${formatSeconds(exp026.information.avgLatencyMs)} in the third. The time spent on analyzing sound and video is not included, so we cannot say that ${exp026.shortId} was slower because of the listening and looking. The model and the way its code is run were different too, so we don't know the exact reason.`,
        ],
      },
      'perception-decision': {
        paragraphs: [
          `The three experiments are missing other records too: ${missingRecords(interpretation.missing_execution_identities)}. So even if we go back through the change history to see what changed and when, we cannot say which of the changes moved the numbers.`,
          `Since July 14, we have recorded for each task whether the listening model was used and how many characters its answer had. In exp027, another experiment that we ran that day on 50 tasks, an answer came back for all ${AUDIO_TASK_COUNT} tasks with audio files. But this experiment also had the listening step turned on, so we cannot compare it with the step turned off. We also do not record yet whether the model that does the work really made use of the answer. An answer does not mean that the model heard the file properly, either. On December 22, we played the audio files from these tasks to the same model separately and asked it about them.`,
          'We know how the three experiments were set up and which numbers they recorded, but we still cannot say whether hearing helped. To find out, we would have to run the same tasks with and without the listening step, change nothing else, and make sure that the listening model really answered. We would also need grading that listens to the sound in the results. As of December 22, 2026, there are no results from such a comparison.',
        ],
      },
    },
  }
}

/**
 * The desktop picture does not wrap its words. What fits: a stage `title` 24
 * characters, and 38 each for its `detail`, `recordedSuccess` and `listeners`.
 */
export const picture: Wording<typeof korean.picture> = ({ rows, exp026 }) => ({
  title: 'What we gave the model, and how many tasks were recorded as a success',
  changedOnce: `Only ${exp026.shortId} changed the model and the way its code is run`,
  stagesLabel: 'Experiment pages of the three experiments',
  stages: [
    { title: 'Tools only', detail: 'Audio files: only name and size' },
    { title: 'Listening model added', detail: 'Only for tasks with audio files' },
    { title: 'Video step added', detail: 'New model, run in the sandbox' },
  ],
  recordedSuccess: 'Information industry tasks succeeded',
  selfChecks: rows.map((row) => `Self-check ${row.information.avgQaScore.toFixed(2)}`),
  listeners: rows.map((row) => row.perceptionPaths.length ? 'Listening model: use not recorded' : 'No listening model'),
  phoneNote: `In ${exp026.shortId} the model and the way its code is run changed too. There is no record of whether the listening model was actually used.`,
})

export const dataSource: Wording<typeof korean.dataSource> = {
  note: 'Settings of the three experiments (perception-note.json)',
  known: 'What is known and what is not',
  audioStep: 'The change that added the listening step',
  sandboxAndVideo: 'The change that added the sandbox and video',
  sandboxRequired: 'The change that made the sandbox a requirement',
  explanation: 'The numbers of successes, the average self-check scores and the times are read from the experiment reports as they were when this site was published. The number of tasks with each type of file, and the scores of the four tasks with audio files, were copied from the list of tasks and the reports. The scores of single tasks in the charts are read from the same reports, and the kinds of reference files and the numbers of the listening test from the list of tasks and the record of that test. Which kind of file a task asks for was written down from its GDPval rubric.',
}

export const states: Wording<typeof korean.states> = {
  loading: 'Loading the numbers for this note.',
  reportsError: (reason) => `The rest of this note cannot be shown because the experiment reports did not load: ${reason}`,
  noteError: (reason) => `The rest of this note cannot be shown because the settings of the three experiments did not load: ${reason}`,
  missing: (ids) => `The rest of this note cannot be shown because the experiment reports do not include ${ids}.`,
  invalid: (sources) => `The rest of this note is not shown because ${sources} no longer matches what we checked when we wrote it.`,
}
