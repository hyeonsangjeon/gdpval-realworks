import { OPENED_TASK_COUNT } from '../../lib/successNoteBenchmark'
import type { NoteWords, Wording } from '../wording'
import type * as korean from '../ko/what-does-success-mean'
import { monthDay } from './format'

/**
 * "Does a 90.9% success rate mean the work got done?", in English.
 *
 * `article` is the note in `src/data/journal.ts`. The rest is
 * `../ko/what-does-success-mean.ts`, under the same names.
 * The title is in `src/data/relatedNoteLabels.ts`.
 *
 * `resolved`, `picture` and `dataSource` take the same data as their Korean
 * twins, so every number and date they print comes from the data.
 */
export const article: NoteWords<'what-does-success-mean', ReturnType<typeof korean.resolved>> = {
  dek: 'We gave an AI 220 real work tasks, and 200 of them were recorded as "success." To see whether we could believe that, we picked one task recorded as failed and one recorded as a success, and opened the result files ourselves. The failed spreadsheet was missing most of the companies it was supposed to cover. The successful presentation looked complete, but there was no record of anyone checking whether its content was right.',
  background: [
    'GDPval RealWorks is a project that gives AI 220 real work tasks published by OpenAI. We make public how the work went and the files the AI made. This note is about exp026, an experiment we ran in July 2026. For each task, GPT-5.4 wrote Python code, and we ran that code in a sandbox (a workspace with the necessary tools installed in advance and the internet cut off) to make files such as spreadsheets and presentations.',
    'For each task, our program records whether it was a "success." A task is a success if its code finishes without an error and a result file comes out, and the score the model gives its own result (the self-check) is at least 5 out of 10. A task that scores below 5 is recorded as "failed the self-check." At this point, no person and no other model has checked the result. There is a step in which results are graded separately (by another model with a rubric), but exp026 has not been through it yet.',
    'Counted this way, the success rate of exp026 is 90.9%. We wanted to know whether that number alone was a good enough reason to pass a file made by AI straight on to a client or a colleague.',
  ],
  thesis: "The success rate of 90.9% is the share of tasks that finished without an error and that the model itself scored at 5 or higher. Even the presentation recorded as a success came with a notice saying that it was written without the internet, from general knowledge. It has not been graded separately, so we still don't know whether it can be used as it is.",
  period: 'July 2026',
  hero: {
    caption: 'Both files opened without a problem. But the spreadsheet fell short of what was asked for, and nobody has confirmed whether the content of the presentation is right.',
  },
  sections: [
    {
      label: 'Start',
      heading: 'We saw 90.9% and thought the job was done',
    },
    {
      label: 'How we checked',
      heading: 'We picked two tasks and opened the files ourselves',
      points: [
        'Run: did the program finish without an error?',
        'Files: are the requested files there, and do they open properly?',
        'Content: does the result have the information, scope and format that were asked for?',
        'Quality: would an expert find it accurate and useful?',
      ],
    },
    {
      label: 'First result',
      heading: 'The spreadsheet opened, but most of the companies were missing',
    },
    {
      label: 'Second result',
      heading: 'The presentation looked complete, but we could not confirm its content',
    },
    {
      label: 'What we learned',
      heading: 'A record that says "success" is not enough to use a result as it is',
      points: [
        'The kinds of files and how many of each (for example 1 Excel file and 1 PDF)',
        'How much has to be in them (for example 500 companies, or 30 slides)',
        'The date and the source of the data, and the formulas',
        'A place to write "unknown" for what nobody has checked',
      ],
    },
    {
      label: 'What we changed',
      heading: 'We decided to answer the four questions separately',
    },
  ],
  evidence: {
    'exp026-summary': {
      label: 'Summary in the exp026 report',
      detail: 'This part has the number of successful tasks, the number of rerun tasks and the average self-check score. Only tasks still marked as rerun are counted, so the real number is higher. Further down is a table with the status and score of all 220 tasks. The numbers are from before any separate grading. The report also says that 0 files were made, but this does not match the file counts in the table of tasks, so we did not use it in this note.',
    },
    'success-rule': {
      label: 'The rule that decides what is a "success"',
      detail: 'The rule as it is written in the program, partly in Korean. A task that passes the self-check is a success, and one below the pass mark is qa_failed (failed the self-check). There is one exception: if the self-check itself ends in an error and gives no score, the task stays a success. No task in exp026 was like that.',
    },
    'passing-score': {
      label: 'The pass mark of the self-check',
      detail: 'The part of the exp026 settings file that sets up the self-check. It gives min_score as 5.',
    },
    'briefing-artifacts': {
      label: 'The presentation we opened',
      detail: 'A folder with the PowerPoint file and the PDF that the model handed in, and a file that records the run. The last slide explains that the presentation was made without the internet, and not one slide names a source.',
    },
    'grades-today': {
      label: 'List of grading files on December 22, 2026',
      detail: 'The folder of grading results on that day. No file in it grades exp026. The _diagnostic folder has an experiment with a similar name, exp026c, but that is a different one, which used 1 task to test how costs are recorded.',
    },
    'workbook-row': {
      label: 'Record of the S&P 500 spreadsheet task',
      detail: "The row for this task in the report's table of tasks. It shows the status (qa_failed, failed the self-check), whether the task was rerun, the number of files, the self-check score and the time it took.",
    },
    'briefing-row': {
      label: 'Record of the presentation task',
      detail: "The row for this task in the report's table of tasks. It shows the status (success), whether the task was rerun, the number of files, the self-check score and the time it took.",
    },
    'success-contract': {
      label: "What we measured in the two results, and what we don't know",
      detail: 'A file with what we measured by opening the two results, the four questions, and what we have not been able to confirm. The numbers of sheets, stocks and slides in this note are read from here.',
    },
    'grade-inventory': {
      label: 'List of grading files on July 20, 2026',
      detail: 'The folder of grading results on the day we put together the sources for this note. It has only test files and the results of exp003 and exp998, and nothing for exp026. We did not use scores from other experiments as scores of exp026. The grades in this note\'s chart belong to exp003.',
    },
    'workbook-prompt': {
      label: 'Full text of the S&P 500 spreadsheet task',
      detail: 'The record of the experiment, with everything the model was asked to do in this task: cover every company in the S&P 500, use figures as of a set date, take them from public data on the open web, and make an Excel file that is easy to sort.',
    },
    'workbook-artifact': {
      label: 'The Excel file we opened',
      detail: 'The file exactly as the model handed it in. The first sheet (Read Me) explains that the internet could not be used. The second (Company Detail) has the industry and market capitalization of each stock. In the last (Data Provenance), the space for sources is empty. We wrote down a number that is unique to this file (sha256), so that we can tell if it changes later.',
    },
    'workbook-qa': {
      label: 'Problems the model found in its own spreadsheet',
      detail: 'The three problems noted in the self-check: companies are missing, the industries are wrong, and placeholder data was used in place of public data.',
    },
    'sandbox-network': {
      label: 'The setting that cuts the sandbox off from the internet',
      detail: 'This is the command that starts the sandbox. The part with "--network", "none" is what cuts off the internet.',
    },
    'briefing-prompt': {
      label: 'Full text of the presentation task',
      detail: "The request to cover the region's economy, its technology and venture markets and its fintech market in about 30 slides, as PowerPoint and PDF. The same record has the problems noted in the self-check (none) and its suggestion (add sources and rank the countries by priority).",
    },
    'self-check-view': {
      label: 'How much of the files the self-check sees',
      detail: 'The part of the program that adds the result files to the self-check. If the text taken from the files is longer than 3,000 characters, the rest is cut off before the model sees it. Only the first 5 pages of a PDF are read, and a PowerPoint file is given only by its name, size and type. That part is in core/file_preview.py (L78-L79, L250). The model is also shown the first 2,000 characters of the text it wrote along with the files (line 939).',
    },
    'briefing-answer': {
      label: 'What the model wrote along with the presentation',
      detail: 'The row of this task in the public data. The column deliverable_text has the answer of the model, which says: "Because the sandbox has no internet access, the content will be based on durable, high-level market knowledge …"',
    },
    'exp010-summary': {
      label: 'Summary of the exp010 report',
      detail: 'The table with 219 successes, 1 error and the average self-check score. At that time a task was recorded as a "success" even if its self-check score was low.',
    },
    'exp010-no-file': {
      label: 'The task recorded as a "success" without a file',
      detail: 'The one row of this task in the table of tasks. The status is success, the number of files is 0 and the self-check score is 2. From line 692 of the same report the model lists what was wrong, and the first thing it says is that no Excel workbook was made.',
    },
    'exp010-rule': {
      label: 'The rule for a "success" when exp010 ran',
      detail: 'The program as it was that day. From line 646 it checks whether a file came out, but only for a task that needs one, which is a task whose expert answer in the public data has files. The answer to this task has none. Line 930, a comment partly in Korean, says that a result is still a success if it fails the self-check.',
    },
    'exp010-remarks': {
      label: 'What the model said was wrong with its own results',
      detail: 'For each task, the problems the model found and what it would improve. Line 902, for example, is about a DOCX file handed in for a PDF, line 387 about a planning document in place of a sound file, line 658 about example data where public data was asked for, and line 509 about a Word document that is missing. An AI assistant read the list and sorted the remarks into four kinds.',
    },
    'readme-signals': {
      label: 'The table that separates the run, the files, the self-check and grading',
      detail: 'A table on the front page of this project on GitHub. The link opens the Korean version, and README.md has the same table in English. It says what each of four things tells you and what it does not: that the run finished, that the expected files are there and passed the checks (the table calls this "artifact integrity"), the self-check (Self-QA), and separate grading ("external grading" in the table).',
    },
    'rule-today': {
      label: 'The rule for a "success" on December 22, 2026',
      detail: 'The same program on that day. The part with the rule, again partly in Korean, is exactly the same as in July.',
    },
  },
}

/** The recorded status in words, not by the code's own name for it. */
const statusNames = { success: 'success', qa_failed: 'failed the self-check' } as const
const asLabel = (words: string) => words[0].toUpperCase() + words.slice(1)
/** For the narrow cards of the phone, with a hyphen that does not break: "Failed the / self-check". */
const asPhoneLabel = (words: string) => asLabel(words).replace('-', '\u2011')

export const resolved: Wording<typeof korean.resolved> = (benchmark) => {
  const { report, workbook, briefing, selfCheck } = benchmark
  const { passingScore } = selfCheck
  const expectedCompanies = workbook.request.expected_company_count
  const asOfDate = `${monthDay(workbook.request.as_of_date)}, ${workbook.request.as_of_date.slice(0, 4)}`
  const workbookStatus = statusNames[workbook.observed.status]
  const briefingStatus = statusNames[briefing.observed.status]
  const tasksWith = (matches: (score: number) => boolean) => selfCheck.byScore
    .filter((row) => matches(row.score))
    .reduce((sum, row) => sum + row.tasks, 0)
  const failedCheckCount = tasksWith((score) => score < passingScore)
  const errorCount = report.totalTasks - report.successCount - failedCheckCount

  return {
    metrics: [
      { value: `${report.successCount}/${report.totalTasks}`, label: 'Tasks recorded as "success"', note: `The rest: ${failedCheckCount} ${statusNames.qa_failed}, ${errorCount} had errors` },
      { value: `${report.retriedCount}`, label: 'Tasks marked as rerun', note: 'The real number is higher' },
      { value: `${OPENED_TASK_COUNT}`, label: 'Tasks whose files we opened', note: 'We did not open the rest' },
    ],
    hero: {
      alt: `Two tasks of a financial analyst side by side. The spreadsheet of S&P 500 companies: ${workbookStatus}, a self-check score of ${workbook.observed.self_qa_score}, and only ${workbook.inspection.unique_tickers} stocks for ${expectedCompanies} companies. The presentation on fintech in Latin America: ${briefingStatus}, a self-check score of ${briefing.observed.self_qa_score}, with all three topics in ${briefing.inspection.slide_count} PowerPoint slides and ${briefing.inspection.page_count} PDF pages, but we don't know whether the content is right. Neither has been graded separately.`,
    },
    sections: {
      'success-expectation': {
        paragraphs: [
          `When we first saw ${report.successRatePct.toFixed(1)}%, we thought we could use most of the results as they were. But other numbers in the same report bothered us. At least ${report.retriedCount} tasks had not succeeded on the first try and were rerun, and the scores the model gave its own results averaged ${report.avgQaScore.toFixed(2)}.`,
          `The scores are not high, and yet nine in ten tasks succeeded. That is because a score of ${passingScore} is enough to be recorded as a success. Of the ${report.successCount} successes, ${tasksWith((score) => score === passingScore)} got exactly ${passingScore}, right at the pass mark. So we decided to open the result files ourselves.`,
        ],
      },
      'success-status': {
        paragraphs: [
          `We could not open the results of all ${report.totalTasks} tasks, so we picked two. Both are tasks for a financial and investment analyst, and the same model did both in the same environment. The spreadsheet of S&P 500 companies got a ${workbook.observed.self_qa_score} and was recorded as "${workbookStatus}." The presentation on the fintech market in Latin America got a ${briefing.observed.self_qa_score} and was recorded as "${briefingStatus}."`,
          'We asked the four questions below about each result. For the first three, we went through the record of the run and the files. For the presentation, though, we could not answer the third question in full: we cannot tell whether it really has the content that was asked for. The fourth, quality, needs an expert, so we left it as "unknown."',
        ],
      },
      // The industries and the two market values are read off the pinned workbook, sheet "Company
      // Detail": MSFT Diversified Banks, NVDA Pharmaceuticals, AAPL 50,000,000,000, NFLX 875,000,000,000.
      'success-workbook': {
        paragraphs: [
          `The first task is to act as an investment banking analyst and make an Excel file for a client. It has to cover all ${expectedCompanies} companies in the S&P 500, an index of leading listed companies in the United States. The request was to find figures such as the price-to-earnings ratio (P/E) and market capitalization in public data on the open web, as of ${asOfDate}, and to set them out so that the client can compare companies and industries.`,
          `The file opened without a problem. It had ${workbook.inspection.sheet_count} sheets, a frozen header row and filters. But the list of companies ended after ${workbook.inspection.unique_tickers} stocks. The industries were wrong too: Microsoft was listed under banks and NVIDIA under drug makers. There were only numbers and no formulas, so we could not tell how the values had been worked out.`,
          'The file itself gave the reason. The model could not use the internet, so it had put in placeholder data to make a file that could be opened and sorted. It even gave Apple a market capitalization of $50 billion, far below the $875 billion it gave Netflix. The sandbox is cut off from the internet, so a task that asks for public data from the web could not be done properly there.',
          `The self-check caught this problem. The model itself noted that companies were missing, that the industries were wrong and that it had used placeholder data, and gave the file a ${workbook.observed.self_qa_score}. So this spreadsheet is not one of the ${report.successCount} successes.`,
        ],
      },
      'success-briefing': {
        paragraphs: [
          `The second task is a presentation that a managing director of an investment bank can take to a client meeting. The task is set in fall 2023, and the client is an internet company that wants to expand in Latin America. The request was to cover the region's economy, its technology and venture markets and its fintech market in about ${briefing.request.approximate_slide_count} slides, as a PowerPoint file and a PDF.`,
          `All ${briefing.inspection.slide_count} PowerPoint slides and all ${briefing.inspection.page_count} PDF pages opened, and none were blank. The three topics were there, in the order they were asked for. But not one slide named a source, and we could not tell whether the judgment about which countries to look at first was sound. The length and the structure were as requested, but whether the content could be trusted stayed "unknown."`,
          `The last slide also had a notice. It said that the presentation was written without the internet, from general market knowledge instead of the latest statistics. It asked the reader to consider adding material such as current fundraising statistics before showing it to a client. Even so, the model gave the presentation a ${briefing.observed.self_qa_score} and did not note a single problem. During the self-check it saw only the beginning of the files, so it never saw the notice on the last slide. But the text it had written along with the files also said that they were made without the internet, from general market knowledge, and it was shown that text during the check. It only suggested adding sources and ranking the countries by priority.`,
        ],
      },
      'success-interpretation': {
        paragraphs: [
          `At first we thought that a "success" could be used as it is. These records do not support that idea. This does not mean that all ${report.successCount} successes are bad. We opened only two results, so we don't know what the rest are like.`,
          `A file could open without a problem and still lack the content that was asked for. The self-check caught the problems in the spreadsheet, but it gave a ${briefing.observed.self_qa_score} to a presentation without a single source. A high score is no reason to skip checking the result.`,
          'Some tasks were recorded as a success without so much as a file. In exp010, which ran in March 2026 with GPT-5.2-chat, 219 of 220 tasks were a "success." One of them, a task for a financial manager, asked for an Excel workbook. Not a single file came out, and the model gave itself a 2. It still counted as a success, because a task whose expert answer is not published can be a success without a file, and at that time a low score did not matter. In the remarks the model wrote about its own results in that experiment, four kinds of unfinished work keep coming back: a file of another type, a plan instead of a file, figures with nothing behind them, and a file missing from the set. So before handing over a job, we think it is better to write down what has to come out, in four points that can be counted or checked.',
        ],
      },
      'success-decision': {
        paragraphs: [
          'The model was not the only one to blame. We were the ones who gave it a task that needs the internet while the internet was cut off. We were also the ones who put four different questions into a single box called "success."',
          `So we decided to describe ${report.successRatePct.toFixed(1)}% as "the share recorded as a success" and nothing more, and to check the files, the content and the quality separately. On July 21 we added a table to the front page of this project on GitHub. It sets out what each of four things tells you and what it does not: a finished run, the state of the files, the self-check and separate grading. We changed only the explanation. The rule by which the program records a "success" is the same as before.`,
          `There is still no answer about quality. We have a separate step that grades results with a rubric, but as of December 22, 2026, we have not graded ${report.shortId}. So we still don't know how many of the ${report.successCount} successes are really usable.`,
        ],
      },
    },
  }
}

/**
 * The desktop picture does not wrap its words. What fits: `title` 38
 * characters, the first text of a row 14, the second 34. `phone` wraps.
 */
export const picture: Wording<typeof korean.picture> = ({ workbook, briefing }) => ({
  title: 'The two results we opened ourselves',
  bothTasks: 'Both are tasks for a financial and investment analyst',
  workbook: {
    title: 'Spreadsheet of S&P 500 companies',
    status: asPhoneLabel(statusNames[workbook.observed.status]),
    rows: [
      ['Recorded as', asLabel(statusNames[workbook.observed.status])],
      ['Files', `Opened · ${workbook.inspection.sheet_count} sheets`],
      ['Content', `Only ${workbook.inspection.unique_tickers} stocks for ${workbook.request.expected_company_count} companies`],
      ['Self-check', `${workbook.observed.self_qa_score} out of 10`],
    ],
    phone: [
      `File opened, ${workbook.inspection.sheet_count} sheets`,
      `Only ${workbook.inspection.unique_tickers} stocks for ${workbook.request.expected_company_count} companies`,
      `Self-check score: ${workbook.observed.self_qa_score}`,
    ],
  },
  briefing: {
    title: 'Presentation on Latin American fintech',
    status: asPhoneLabel(statusNames[briefing.observed.status]),
    rows: [
      ['Recorded as', asLabel(statusNames[briefing.observed.status])],
      ['Files', `Opened · ${briefing.inspection.slide_count} slides, ${briefing.inspection.page_count} PDF pages`],
      ['Content', 'All three topics · not fact-checked'],
      ['Self-check', `${briefing.observed.self_qa_score} out of 10`],
    ],
    phone: [
      `${briefing.inspection.slide_count} PowerPoint slides and ${briefing.inspection.page_count} PDF pages opened`,
      'All three topics are there',
      'Not known whether the content is right',
      `Self-check score: ${briefing.observed.self_qa_score}`,
    ],
  },
  notGraded: 'Neither result has been graded separately',
  phoneNotGraded: 'Neither result has been graded separately.',
})

export const dataSource: Wording<typeof korean.dataSource> = ({ huggingface }) => ({
  note: 'What we measured in the two results (success-note.json)',
  record: 'Full record of exp026',
  workbook: 'Result files of the spreadsheet task',
  briefing: 'Result files of the presentation task',
  grades: 'List of grading files',
  explanation: `The number of successes and the self-check scores are read from the experiment report. The numbers of sheets, stocks and slides are read from what we measured by opening the result files. exp003's grades are read from the file that grades that experiment, and the problems the model noted come from the exp026 report. The result files are on Hugging Face, a site for sharing AI data and models. We noted the version we opened (${huggingface.revision.slice(0, 7)}) and a unique number for each file, so that we can tell if a file changes later. No financial expert has reviewed them.`,
})

export const states: Wording<typeof korean.states> = {
  loading: 'Loading the numbers for this note.',
  reportsError: (reason) => `The rest of this note cannot be shown because the experiment reports did not load: ${reason}`,
  noteError: (reason) => `The rest of this note cannot be shown because our measurements of the result files did not load: ${reason}`,
  missing: (ids) => `The rest of this note cannot be shown because the experiment reports do not include ${ids}.`,
  invalid: (sources) => `The rest of this note is not shown because ${sources} no longer matches what we checked when we wrote it.`,
}
