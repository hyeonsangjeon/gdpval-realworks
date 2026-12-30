export const TASK_TOTAL_PLACEHOLDER = '{TASK_TOTAL}'

/** Said wherever the judge and the model that did the tasks have one name. */
export const JUDGE_IS_SOLVER = 'The judge is the same model that did the tasks.'

export const tooltipTexts = {
  grading: {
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
        'Grading: how the answers are judged, how far a score can be trusted, and every grading in one list.',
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
  footer: 'An (i) beside a word explains it. Point at a mark in a chart to read its number. The keyboard works too: Tab goes to a chart, and the arrow keys go from mark to mark.',
} as const
