/**
 * A made-up `composed-report-v2` entry, for tests only.
 *
 * It is exp042's published entry under another name, with the blocks
 * `scripts/compose_full220.py` adds to `meta.composition`: the judge, what the
 * runs booked, the tasks judged by ear, the tasks without a score and the
 * comparison. Every score, count and amount in those blocks is invented. Nothing here is a result, and no
 * experiment is called exp990. That the real builder writes this shape is
 * checked from the other side, in `test_compose_full220.py`.
 */

export const V2_ID = 'exp990_made_up_full220';
export const V2_SHORT_ID = 'exp990';

const both = (zero, only) => ({
  unjudged_as_zero: { this: zero[0], other: zero[1], difference: zero[2] },
  judged_only: { this: only[0], this_tasks: only[1], other: only[2], other_tasks: only[3] },
});

export const V2_BLOCKS = {
  schema_version: 'composed-report-v2',
  judge: { model: 'gpt-5.6-sol', reasoning_effort: 'max' },
  booked: [
    {
      what: 'solving', basis: 'made_up_list_prices', usd: 1234.5,
      runs: ['exp037_sol_first25', 'exp039_sol_next98', 'exp040_sol_last97', 'exp041_sol_retry10'],
    },
    {
      what: 'judging', basis: 'made_up_observed_prices', usd: 67.8,
      runs: ['exp037_sol_first25', 'exp039_sol_next98', 'exp040_sol_last97', 'exp041_sol_retry10'],
    },
  ],
  listening: {
    model: 'gpt-audio-1.5',
    evidence: 'docs/astra-preregistration-amendment-12.md',
    tasks: [
      {
        task_id: '38889c3b-e3d4-49c8-816a-3cc8e5313aba', occupation: 'Audio and Video Technicians',
        items: 1, without_verdict: 0, other_items: 7, other_without_verdict: 2,
      },
      {
        task_id: 'ff85ee58-bc9f-4aa2-806d-87edeabb1b81', occupation: 'Audio and Video Technicians',
        items: 20, without_verdict: 9, other_items: 22, other_without_verdict: 12,
      },
    ],
  },
  unscored: [
    { task_id: '11e1b169-5fb6-4d79-8a83-82ddf4987a85', outcome: 'content_filter', other_scored: false },
    { task_id: '46b34f78-6c06-4416-87e2-77b6d8b20ce9', outcome: 'timeout', other_scored: true },
    { task_id: '4c18ebae-dfaa-4b76-b10c-61fcdf26734c', outcome: 'timeout', other_scored: true },
    { task_id: '5a2d70da-0a42-4a6b-a3ca-763e03f070a5', outcome: 'grader_side', other_scored: true },
    { task_id: '7de33b48-5163-4f50-b5f3-8deea8185e57', outcome: 'grader_side', other_scored: false },
  ],
  comparison: {
    with: 'exp042_sol_full220',
    model: 'gpt-5.6-sol',
    solved: { first: '2026-11-10', last: '2026-11-27' },
    first_attempt: both([70.11, 79.63, -9.52], [80.22, 199, 86.3, 203]),
    with_retry: both([75.33, 83.71, -8.37], [81.44, 209, 86.46, 213]),
    judged_for_both: {
      tasks: 204, this: 81.55, other: 86.66, mean_difference: -5.12, lower_bound: -6.01,
      mean_difference_exact: '-26112/5100', lower_bound_exact: '-30651/5100',
      higher: 60, lower: 140, equal: 4,
      rule: 'docs/astra-preregistration.md', seed: 20261217, resamples: 100000,
      order: "the first attempts' task lists, in the order of the runs",
    },
    served_model: {
      checked: ['exp037_sol_first25', 'exp039_sol_next98'],
      not_checked: ['exp040_sol_last97', 'exp041_sol_retry10'],
    },
    judge_drift: {
      tasks: 20, mean: 0.62, record: 'batch-runner/docs/run_records/astra_p2_readout_20261219/p2_readout.json',
    },
  },
};

/** exp042's report, or its index entry, as the made-up entry. */
export function asV2(report) {
  const copy = structuredClone(report);
  copy.meta.experiment_id = V2_ID;
  copy.meta.model = 'made-up-model';
  copy.meta.experiment_name = 'A made-up entry, all 220 tasks';
  copy.meta.composition = { ...copy.meta.composition, ...structuredClone(V2_BLOCKS) };
  if ('short_id' in copy) copy.short_id = V2_SHORT_ID;
  return copy;
}
