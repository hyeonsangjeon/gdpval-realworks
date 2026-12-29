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
  kpi: {
    bestSuccessRate:
      'The largest share of tasks that one run finished. Finishing says that the run left an answer, not that the answer is good: for that see the judged scores on the Results and Grading pages.',
    experiments:
      `The runs in this list. Most ran all ${TASK_TOTAL_PLACEHOLDER} tasks, a few only some of them. They differ in model, instructions and tools.`,
    tasksEvaluated:
      'Tasks in a full run: real work from 9 industry sectors and 44 occupations (the public GDPval gold set). A few runs did fewer.',
    bestQaScore:
      'The highest average that a model gave its own answers, from 0 to 10. It is not a judge\'s score, and the newest runs did not rate themselves. The judged scores are on the Results and Grading pages.',
  },
  leaderboard: {
    experiment:
      'The name of the run, such as exp003. Click a row to see the result of every task.',
    model:
      'The model that did the tasks. The list holds runs of several models.',
    strategy:
      'How the run was set up: instructions, reasoning steps, token limits and tools.',
    progress:
      'The success rate as a bar. No run in this list is still going on.',
    successRate:
      'The share of tasks that finished with an answer. In exp025 and exp026 an answer counts only if it also passed the model\'s own check. By the rule of the other runs their share would be higher. It says nothing about how good the answers are. Colors: 96% and more green, 90% and more amber, below 90% red.',
    deltaBest:
      'Points below the run that finished the most tasks. It does not compare the quality of the answers.',
    qaScore:
      'The average score the model gave its own answers, from 0 to 10. A dash means that the run did not rate itself. The judged scores are on the Results and Grading pages.',
    tasks: 'Completed tasks / total tasks.',
  },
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
      'The model that marks the outputs against the rubric. On some pages it is the same model that produced them: compare the two names.',
  },
  health: {
    row:
      'Run-quality diagnostics: judge call success rate, pass rates by decision type, and cost/latency totals. Distinct from the score itself.',
    judgeErrorRate:
      'Percentage of judge-decided rubric items that failed (timeout, parse error, or token limit). These items are excluded from score denominators but remain visible here. Alert threshold > 5% — unreliable run.',
    judgePassRate:
      'Pass rate among LLM-judge-decided rubric items (content-quality criteria). Distinct from precheck (deterministic structural checks).',
    precheckPassRate:
      'Pass rate among deterministically checked items (filename, sheet name, format).',
    judgeCalls:
      'Total number of LLM-judge API calls used during grading. Per-experiment cost proxy.',
    judgeLatency:
      'Total wall-clock seconds spent inside the judge LLM during this grading run.',
    calibrationMae:
      'Mean Absolute Error of Self-QA vs Rubric across all tasks. Lower = better model self-awareness. <10pp is well-calibrated.',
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
      "Average pass rate across rubric items per task. OpenAI exposed only task-level 0/1; we expose item-level partial credit derived from the full rubric.",
    highMagnitudeItems:
      "Pass rate over rubric items whose |max score| reaches 4 — the highest-scoring items, NOT the required ones. The rubric's own `required` field is null on all 10,453 items, so score magnitude stands in for necessity. Diagnostic only: it is not a pass gate and not part of the score. Shown with its denominator, because a rate over 3 items and a rate over 300 read the same otherwise.",
    structureVsReasoning:
      "Splits deterministic verification (file format, sheet names, etc.) from LLM judgement (content correctness). Large gap = strong structure but weak reasoning, or vice versa.",
    sectorHeatmap:
      "Visualizes per-sector pass rates so weak sector + weak category combinations stand out. Color: the higher the rate, the darker the green in the light theme and the lighter in the dark one. Everything below 57.5% is alike.",
    scoreDensity:
      "OpenAI's hosted grader produced only 4 task-level scores (0/33/67/100). Our item-level partials roll up to 10 buckets across the full 0–100% range.",
    rubricSeverity:
      "Groups rubric items by weight and plots pass rate per weight. A sharp drop signals the difficulty threshold where the model breaks down.",
    routeExposure:
      "How much of this run's scored rubric weight was decided by the audio sub-judge, recomputed from each item's recorded route. It matters because that sub-judge was measured against synthetic clips whose answers were known and scored a discrimination of 0.00 — no better than a coin, and more confident when wrong. A run that recorded no route at all reads `not recorded`, never `none`: never asked and asked-and-found-none are different answers.",
  },
} as const

export const sectionHintTexts = {
  leaderboard:
    `Each row is one run: a model, a set-up and up to ${TASK_TOTAL_PLACEHOLDER} tasks. A few rows put several runs of one model together, and their pages say so. The numbers say how many tasks finished and how the model rated its own answers. For judged scores, go to Results or Grading.`,
  trend:
    'Track how success rates, QA scores, and error counts evolve across experiments. X-axis is ordered by experiment date.',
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
        'Runs: the runs over all tasks and a few small ones, and how many tasks each finished. A few rows put several runs together.',
        'Trends and Errors: how the runs went over time, and why tasks did not finish.',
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
  footer: 'An (i) beside a word explains it. Point at a mark in a chart to read its number. On the Results page and in the Notes the keyboard works too: Tab goes to a chart, and the arrow keys go from mark to mark.',
} as const
