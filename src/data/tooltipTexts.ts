import {
  NEAR_PERFECT_DEF,
  NEAR_ZERO_DEF,
  PARTIAL_DEF,
  SCORE_BANDS_HINT,
} from './scoreBands'

export const TASK_TOTAL_PLACEHOLDER = '{TASK_TOTAL}'

/** Said wherever the judge and the model that did the tasks have one name. */
export const JUDGE_IS_SOLVER = 'The judge is the same model that did the tasks.'

export const tooltipTexts = {
  errors: {
    errors:
      'Tasks that ended without an answer: the code failed, time ran out, the service broke off or refused, or a content filter stopped the model.',
    retried:
      'Tasks that ran again in a later round because they had failed. Tries repeated inside a task are not counted: exp034 and exp035 had such tries.',
    recovered:
      'Retried tasks that succeeded in the end, over all retry rounds. In exp025 and exp026 a task also had to pass the model\'s own check.',
  },
  grading: {
    perfect: `${NEAR_PERFECT_DEF} Rubric-based, automated.`,
    partial: `${PARTIAL_DEF}`,
    zero: `${NEAR_ZERO_DEF} Rubric-based, automated.`,
    graderDisagreement:
      'Cases where multiple judges scored the same task differently. Visible only in multi-judge mode (Phase B). High rates may indicate ambiguous rubric criteria.',
    ci:
      'These tasks are only a sample. With other tasks of this kind the average would probably (95%) stay within this many points. It is 1.96 × the standard deviation of the task scores ÷ the square root of their number. Mistakes of the judge are not in it. Below 20 tasks no ± is shown.',
    judgeVsInference:
      'The AI model that marked the files. It goes through the checklist of a task line by line and gives the points of each line that is met. The score of the task is the share of the points that the files got.',
  },
  health: {
    row:
      'How much work the judge did on this run, and how much of it failed. It is not part of the score.',
    judgeErrorRate:
      'Lines that the judge could not read or mark, for example because a call failed. They are left out of the score of their task. Above 5% the number is red.',
    judgePassRate:
      'Of the lines that the judge marked, the share that was met.',
    precheckPassRate:
      'Of the lines that a fixed check in our program marked, such as the name of a sheet, the share that was met. A dash means that no line was marked that way.',
    judgeCalls:
      'How often our grader asked a model, with the calls about pictures and sound and the repeated ones.',
    judgeLatency:
      'The time of all these calls added up. Many ran side by side.',
  },
  calibration: {
    selfQa:
      'Self-rated quality score during inference (0-10). The inference model evaluates its own output. Distinct from the rubric grade.',
    rubric:
      'Score by a judge model against the rubric. On some pages the judge is the same model.',
    gap:
      'Rubric − Self-QA (percentage points). Negative = model overconfident (risk). Positive = model underconfident. |Δ| ≤ 10pp is well-calibrated.',
    status:
      'Aligned (|Δ|≤10): well-calibrated. Overconfident (Δ<-10): model overestimates its own work. Underconfident (Δ>10): model underestimates.',
  },
  badge: {
    judged:
      'An AI model, called the judge, marked the files of this run against a checklist for each task (some pages call it the rubric). The first box on this page names the judge and gives the average.',
    notJudged:
      'This site has no judged score for this run. A Self-QA score on this page is the one the model gave itself.',
  },
  wow: {
    rubricCoverage:
      "The judge goes through the checklist of a task line by line. This is the share of the lines with a mark that were met, over all tasks that it read. A line met only in part counts as not met here, although it earned some of its points. For a line with a minus, met means that no points were taken.",
    highMagnitudeItems:
      "The share of the checklist lines worth 4 points or more that were met. The checklists have a field named `required`, but it is null on all 10,453 lines, so these are the lines worth the most points and not the required ones. For information only: it is not a pass gate and not part of the score.",
    structureVsReasoning:
      "Some lines can be marked by a fixed check in our program, such as the name of a sheet. The AI judge marks the others. The bar shows how many of those lines were met.",
    sectorHeatmap:
      "The share of the checklist lines that were met in each sector. The more a cell stands out, the higher its share.",
    rubricSeverity:
      "OpenAI gave every line of a checklist a number of points. Lines with a minus take points away: there, met means that none were taken.",
    routeExposure:
      "The share of the points of all scored lines that a listening model decided for the judge. 'not recorded' means that the run did not record how its lines were read, which is not the same as none.",
  },
} as const

export const sectionHintTexts = {
  errors:
    'This tab shows the tasks that ended without an answer. "Recovered" counts the tasks that succeeded after a retry. In exp025 and exp026 a task also had to pass the model\'s own check. The texts under AI Failure Insights were written by an AI.',
  grading:
    `An AI judge marks the files of a run against the checklist of each task. ${SCORE_BANDS_HINT}`,
} as const

export const aboutContent = {
  title: 'How to read this dashboard',
  sections: [
    {
      heading: 'What was tested',
      body: `GDPval is a set of ${TASK_TOTAL_PLACEHOLDER} tasks from real office work: 44 jobs in 9 sectors. AI models did these tasks here and handed in files, such as a report, a table or a drawing.`,
    },
    {
      heading: 'The pages',
      bullets: [
        'Results: the runs over all tasks that an AI judge has scored, side by side.',
        'Runs: every run in one list, the full ones and the small tests, with what was different about each. Above the list: how many tasks they finished and how they were scored, by date.',
        'Errors: why tasks did not finish.',
        'Grading: the judged scores, also of small runs.',
        'Notes: what we learned, written to be read.',
      ],
    },
    {
      heading: 'Three numbers that are easy to mix up',
      bullets: [
        'Judged score (0 to 100): an AI judge marks the files against the checklist of the task. In some runs the judge is the same model that did the work.',
        'Own score (0 to 10), also called QA score: what the model thought of its own answer. A high one does not mean a high judged score.',
        'Success rate: the share of tasks that finished with an answer. It does not say whether the answer is good.',
      ],
    },
  ],
  footer: 'An (i) beside a word explains it. Point at a mark in a chart to read its number. On the Results page, on the page of a grading and in the Notes the keyboard works too: Tab goes to a chart, and the arrow keys go from mark to mark.',
} as const
