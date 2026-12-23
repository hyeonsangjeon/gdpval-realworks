import type { NoteWords, Wording } from '../wording'
import type * as korean from '../ko/why-build-a-sandbox'

/**
 * "Why we built our own workspace for the AI", in English.
 *
 * `article` is the note in `src/data/journal.ts`. `picture` is
 * `../ko/why-build-a-sandbox.ts`, under the same names.
 * The title is in `src/data/relatedNoteLabels.ts`.
 */
export const article: NoteWords<'why-build-a-sandbox'> = {
  dek: 'An AI model cannot make a spreadsheet or a presentation by itself. It writes code that makes the file, and someone has to run that code. We tried three places for that: our own server, Azure and a workspace we built ourselves. This note covers what got better along the way and what problems remain.',
  background: [
    "This project looks at how much of people's work AI can do. We give different models 220 work tasks that OpenAI has published (GDPval) and record the results. One task asks for an Excel file with stock figures for all 500 companies in the S&P 500.",
    "The model's Python code has run in three places. One is our server (a machine we rent from GitHub). Another is an environment managed by Azure, Microsoft's cloud. The third is a workspace we built ourselves, which we call the sandbox.",
    'This note picks out the experiments from late February to mid-July 2026 that have to do with where the code runs. Those from February and March used GPT-5.2-chat, and a task counted as a success if the code finished without an error and a result file came out. Those from May and July used GPT-5.4, and for a success the model also had to give its own result at least 5 out of 10 (the self-check). So the success rates of March and July cannot be compared directly, and neither of them means that the results are good.',
  ],
  thesis: 'Of the same 50 tasks, 23 succeeded without the sandbox and 30 succeeded in it. But we mostly picked tasks that had failed before, several things differed at once, and each side was run only once. So we cannot say for certain that the sandbox made the difference.',
  period: 'February to July 2026',
  hero: {
    alt: "A picture comparing the three places where we ran the model's code. On our server we choose what to install, but the model cannot fix its code on the spot. In Azure's environment the model can fix its code as it goes, but we cannot see inside. Our own workspace has its tools installed in advance and checks the result files, but it has no internet and takes longer.",
    caption: 'Each place where we ran the code had its good points and its weak points.',
  },
  sections: [
    {
      label: 'Start',
      heading: 'We decided to run the code directly on our server',
      paragraphs: [
        "The first two experiments we prepared, exp001 and exp002, were meant for Azure's environment. But on February 25 we switched to running the code directly on our server, and exp003, the next day, was the first to do so. We liked being able to decide which programs to install, and having a record of the error whenever the code stopped.",
        'But that also left all the preparation to us. In exp004, which ran on February 27, the server did not have LibreOffice, an office program, and 7 tasks stopped because of that.',
        'By March 3 we had adjusted the instructions, the time limit and the number of reruns, and in exp008, which ran that day, 215 of 220 tasks succeeded (97.7%). In 4 of the 5 that still failed, the model had guessed the name of an Excel column wrong. It writes all its code at once and hands it over, so it could not fix the mistake on the spot, and two more tries with the error message did not help.',
      ],
    },
    {
      label: 'Comparison',
      heading: 'Azure had a few more successes but was slower',
      paragraphs: [
        'In exp010, on March 4, we kept the settings of exp008 but ran the code in Azure. This time 219 tasks succeeded, 4 more than before (99.5%). But the average time for one task went up from 29.4 to 39.1 seconds.',
        "In Azure's environment the model can try out its code, and if there is an error, fix it and run it again. This may have helped: 3 of the 4 tasks that had failed over a column name in exp008 succeeded here. But those 3 scored only 4, 4 and 2 in the self-check, below 5, and all of them also succeeded in exp011, which we ran on our own server a day later.",
        'But a difference of 4 tasks could also be chance. Each experiment was run only once. Moving to Azure also changed two other things: the guidance our program automatically adds to every task, and the rule for what counts as a success. On our server the code has to finish without an error. In Azure, a task counted as a success even if there was an error along the way, and 3 of the 219 successes have no result file at all, because our program did not insist on one for those tasks. On the other hand, 1 of the 5 tasks that failed on our server seems to have failed because our own program cut the code short, not because of the model.',
        'The order flips if we count only the tasks that the model itself scored at 5 or higher, as we have done since May. Then exp008 has 168 and exp010 has 147. So it is hard to say which place is better.',
      ],
    },
    {
      label: 'Reasons',
      heading: 'Why we built our own anyway',
      paragraphs: [
        "We cannot see inside Azure's environment, and we have no say in which programs are installed there. It also works only with models called through Azure, so we cannot compare another company's model under the same conditions.",
        'We tried installing more tools on our own server, but the number of successes did not go up. In exp011, on March 5, we added about 80 Python tools for sound, documents and maps, and 210 tasks succeeded, 5 fewer than in exp008.',
        'In exp012, on March 8, we had a second model listen to the audio files first and write down what it heard. We ran only 25 tasks, such as sound recording, video editing and news writing, and 24 succeeded. In exp011, which had no such model, the same 25 had all succeeded. But only 4 of these tasks come with audio files, and the one that failed is not among them, so we cannot tell whether the listening helped.',
        'So we decided to build a place of our own that combines the good points of both. There we choose what is installed, as on our server, and the model gets a chance to fix its mistakes, as in Azure.',
      ],
    },
    {
      label: 'Design',
      heading: 'A new workspace for every task, thrown away afterward',
      paragraphs: [
        "The sandbox, which we built in early July, opens a new space for each task and throws the whole thing away when the task is done. LibreOffice, programs for sound and video, and a program that reads text in images are installed in advance. The internet is cut off, so that the model's code cannot affect anything outside.",
        'Once the code has made a file, our program tries to open it. If the file is empty, does not open or is not the type that was asked for, the model is told why and gets one chance to fix it. There are also three steps that help the model before it writes any code.',
      ],
      points: [
        'Checking for tools: we tell the model whether the tools the task needs are installed.',
        'Tool guides: from our guides for sound, video, documents, images and data, we attach the ones that fit the task.',
        'Listening and looking first: a second model that can hear listens to the audio files. For video, our program picks 8 frames from each video, and GPT-5.4 looks at them. What they find is written down and added to the task. The video step was new at this point.',
      ],
      callout: 'On July 1, before the full run, we tried the sandbox on 6 tasks. One of them ran out of memory while combining video footage, so we raised the limit from 5 GB to 8 GB. The video step never ran, because a tool it needs was missing, so this trial cannot tell us whether that step helps.',
    },
    {
      label: 'Results',
      heading: '200 tasks succeeded, but more than 100 had to be rerun',
      paragraphs: [
        'From July 10 to 13 we ran all 220 tasks in the sandbox, and 200 succeeded (exp026, 90.9%). The experiment was so long that we ran it in several parts and reran the failed tasks each time. At least 105 tasks were rerun this way. On July 13 we also fixed an error that had kept the sandbox from deleting its temporary files. Of the 20 tasks that never succeeded, 6 stopped with an error and 14 failed the self-check.',
        'That is lower than the 97.7% of March, but it does not mean that the sandbox is worse. The model is different, and under the rule we used in March, the 14 tasks that failed the self-check would have counted as successes too.',
        'So on July 14, for comparison, we ran 50 of the tasks without the sandbox (exp027). Both experiments used GPT-5.4, and in both, its reasoning effort (how long it thinks) was at the default. We picked 42 tasks that had failed in at least one of two earlier experiments, exp025 in May and exp026 in July, and added 8 that had succeeded in both.',
        'In the sandbox 7 more tasks succeeded, and what went down was the number that stopped with an error. But it was slower. The 19 tasks that succeeded both ways took 84.8 seconds each on average in the sandbox and 65.7 seconds without it. The scores the model gave itself were about the same.',
        "Even so, we cannot say for certain that the sandbox made the difference. We mostly picked tasks that had failed before, so we cannot assume the same gap over all 220. The workspace, the tool guides, the chance to fix files and the instructions all differed at once, and exp026 also had more reruns, so we cannot tell what helped. And because each side was run only once, we don't know how much of the gap was chance.",
        "We also don't know yet how good the results are. As of December 2026, exp003 is the only experiment in this note that has been graded separately, by another model with a rubric.",
      ],
    },
    {
      label: 'Limits',
      heading: 'Problems the workspace did not solve',
      paragraphs: [
        'Because we cut off the internet, the model had no proper way to do tasks that require looking things up. In the task of finding shopping centers on public listing sites, it could not get any real listings. In the S&P 500 task, it put in made-up placeholder values instead of market data. On our server it was much the same. Its internet was not cut off, but the standard guidance our program adds to every task said not to use it. Of the 11 tasks of this kind that failed in the sandbox, 9 also failed both times on the server.',
        "There were still errors in the code, too. Of the 6 tasks that stopped with an error, 3 were software development tasks whose code ended with a quotation mark still open. It looks as if our own program cut the code short when it took it out of the model's answer: the records of a February experiment still hold the part that was cut off in one of these tasks. The model was told about the error and got one chance to fix it, but these 3 stopped all the same. Since July 15, after exp026 had finished, the sandbox has checked the syntax of the code before running it. But as of December 2026 our program still takes the code out of an answer in the same way, so this error can happen again.",
        "We also cannot say yet which place is better. In September we tried to compare them on 5 tasks, changing only the place, but Azure refused all of our requests, so we got no results from its side. Still, which tools the sandbox has and whether it can reach the internet are fixed in advance, so we can repeat a run there later under the same conditions.",
      ],
    },
  ],
  evidence: {
    'paired-analysis': {
      label: 'Analysis of the same 50 tasks',
      detail: 'How the tasks were picked, the number of successes, failed self-checks and errors in both experiments, the times, and what this comparison cannot tell.',
    },
    'azure-plan': {
      label: 'exp001 settings file',
      detail: "Settings made on February 24. Line 97 says to run the code in Azure's code interpreter.",
    },
    'server-start': {
      label: 'The change that added experiments on our server',
      detail: 'On February 25, this change added the settings for exp003 and exp004 for the first time.',
    },
    'run-server': {
      label: 'Settings file for the run',
      detail: 'The settings at the time of exp008. One line says to run on a server that GitHub rents out (ubuntu-latest).',
    },
    'exp004-report': {
      label: 'exp004 report',
      detail: 'The Failure Analysis section has the IDs of the 7 tasks that stopped because LibreOffice could not be found.',
    },
    'config-folder': {
      label: 'Folder of experiment settings files',
      detail: 'It has the settings files of exp006 to exp009. The top of each file says what changed from the experiment before.',
    },
    'exp008-report': {
      label: 'exp008 report',
      detail: 'Results of running directly on our server, with the self-check score of each task and the reasons why 5 tasks still failed in the end.',
    },
    'run-once-code': {
      label: 'The program that runs code directly on the server',
      detail: 'The program at the time of exp008. It takes one answer from the model, pulls out the code and runs it once in a temporary folder. If there is an error, it marks the task as failed and keeps the error message.',
    },
    'exp010-config': {
      label: 'exp010 settings file',
      detail: 'The top of the file says how it differs from exp008. Only one thing changed: the way the code is run.',
    },
    'exp010-report': {
      label: 'exp010 report',
      detail: "Results of the same settings in Azure's code interpreter, with the self-check score of each task.",
    },
    'runner-readme': {
      label: 'Guide to the ways of running code',
      detail: 'The link opens a page in Korean. It says that in the code interpreter the model can fix errors and run its code again, and that only models called through Azure can be used there.',
    },
    'run-place-spec': {
      label: 'Design of the September experiment that compared places to run code',
      detail: "It says that we can neither see inside Azure's environment nor decide what is installed there, and that each way of running code had its own default guidance. Line 164 says that a connection to the internet fails in the sandbox but can work on our server. The Status line at the top says that the September trial ended without a conclusion.",
    },
    'code-interpreter-code': {
      label: 'The program that hands the work to Azure',
      detail: 'The program at the time of exp010. It sends Azure one request, and when the answer comes back, it collects the files and reports a success. It does not check whether the code hit an error along the way.',
    },
    'exp011-config': {
      label: 'exp011 settings file',
      detail: 'The list of newly installed Python tools, and the text that tells the model about them.',
    },
    'exp011-report': {
      label: 'exp011 report',
      detail: 'Results with the extra tools. 210 of 220 tasks succeeded, including all 25 in the Information industry.',
    },
    'exp012-config': {
      label: 'exp012 settings file',
      detail: 'It has the setting for tasks with audio files: a model that can hear listens to them first.',
    },
    'exp012-report': {
      label: 'exp012 report',
      detail: 'Results of the 25 tasks in the Information industry, with a model that can hear added. 24 succeeded.',
    },
    'gdpval-tasks': {
      label: 'The public GDPval tasks',
      detail: 'The full text of all 220 tasks, with their reference files. The S&P 500 file is task 8079e27d, and the search for shopping centers is 0818571f. The four tasks with audio files are ff85ee58, 38889c3b, 4b894ae3 and 75401f7c. The one that failed in exp012, c94452e4, has only PDF and PSD files.',
    },
    'sandbox-readme': {
      label: 'Guide to the sandbox',
      detail: 'The programs installed in advance, the limits on internet and memory, and the steps for checking the results and having them fixed.',
    },
    'exp026-config': {
      label: 'exp026 settings file',
      detail: 'The three additions, the 8 GB memory setting and the setting that gives the model one chance to fix a bad result (repair). The value marked "low" in the file sets the reasoning effort, how long the model thinks, but it never reached the model. We found and fixed this on July 14.',
    },
    'smoke-test': {
      label: 'Record of the trial on 6 tasks',
      detail: 'Which of the 6 tasks passed, why the video task stopped, and the fact that the video step did not run.',
    },
    'exp026-report': {
      label: 'exp026 report',
      detail: 'Results of running 220 tasks in the sandbox. The Failure Analysis section has the reasons for the 6 errors, and for why the tasks that needed material from the internet did not work out.',
    },
    'exp026-self-report': {
      label: 'Public data of exp026',
      detail: 'The original data. For each task it has the instructions, whether it succeeded, the self-check score and a list of the files that were made.',
    },
    'sandbox-fix': {
      label: 'The change that fixed a sandbox error and raised the limit on carrying over',
      detail: "Made on July 13, while exp026 was running. It fixed the error that kept the sandbox's temporary files from being deleted, and raised the number of times an experiment can be split and carried over from 5 to 10.",
    },
    'success-rule': {
      label: 'The change to the rule for counting successes',
      detail: 'Since this change, tasks that fail the self-check are recorded separately and no longer counted as successes. It says that experiments from before and after it cannot be compared by the same standard.',
    },
    'exp027-plan': {
      label: 'Plan for exp027',
      detail: 'How the 50 tasks were picked, what is left out when the code runs without the sandbox, and how the instructions differed. It also explains why the reasoning effort was at the default in both experiments.',
    },
    'exp027-report': {
      label: 'exp027 report',
      detail: 'Results of running the 50 tasks without the sandbox.',
    },
    'grade-list': {
      label: 'Folder of separate grading results',
      detail: 'Most file names start with the number of the experiment that was graded. Of the experiments in this note, only exp003 is here. The exp026c in a subfolder is a different experiment, with a single task run to test how costs are recorded.',
    },
    'server-guidance': {
      label: 'The standard guidance for every task on our server',
      detail: 'The guidance as it was in exp025, in May. Line 41 says not to use the internet ("Do NOT use any external APIs or network requests"). In exp027, in July, it was the same.',
    },
    'exp025-report': {
      label: 'exp025 report',
      detail: 'Results of running all 220 tasks on our server in May, without the sandbox. Its table shows how the tasks that failed in the sandbox had done then.',
    },
    'code-extraction': {
      label: 'The part that takes the code out of the answer',
      detail: 'The program at the time of exp026. The sandbox uses this part too. It takes the text from where the code starts to the first ``` mark, so if the code holds the same mark, it is cut off there. This part was still the same in December 2026.',
    },
    'exp003-first-results': {
      label: 'The first result file of exp003',
      detail: 'The deliverable_text of task 854f3814 holds what was left after the code was taken out. The rest of the code goes on to the line that saves the file.',
    },
    'syntax-check': {
      label: 'The change that checks syntax before the code runs',
      detail: 'Code with a syntax error is not run. The model is told where the error is and asked to fix it.',
    },
  },
}

/**
 * The desktop picture does not wrap its words. What fits is 252 units wide:
 * about 24 characters for `name`, 36 for `when` and 28 for each line under
 * `good` and `bad`. The two lines read as one sentence, because a phone joins
 * them with a comma.
 */
export const picture: Wording<typeof korean.picture> = {
  title: "Three places where we ran the model's code",
  good: 'Good points',
  bad: 'Weak points',
  places: [
    {
      name: 'Directly on our server',
      when: 'From February',
      good: [
        'We choose what to install',
        'and errors are recorded',
      ],
      bad: [
        "The model can't fix its code",
        'and missing tools stop a task',
      ],
    },
    {
      name: "In Azure's environment",
      when: 'Compared in March',
      good: [
        'The model can run its code',
        'and fix it if it fails',
      ],
      bad: [
        "We can't see inside",
        "or use other firms' models",
      ],
    },
    {
      name: 'In our own workspace',
      when: 'From July · the sandbox',
      good: [
        'Tools are already installed',
        'and bad files can be fixed',
      ],
      bad: [
        'No internet',
        'and it takes longer',
      ],
    },
  ],
}
