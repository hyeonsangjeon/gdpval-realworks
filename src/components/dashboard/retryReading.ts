/**
 * How many retried tasks a run got back, round by round. All rounds together are
 * counted for the page of the errors (`triedAgain` in scripts/aggregate-errors.mjs).
 *
 * Import-free, so the tests can load it with esbuild.
 */
export interface RetryRound {
  attempted: number
  recovered: number
  still_failed: number
}

/**
 * The rounds one by one, as they ran. A task's row keeps only the last round it
 * ran in, so the entry of an earlier round leaves out every task that went on
 * to a later one: exp003 has 23 in round 1 and 14 in round 2, and round 1 ran
 * all 37 again.
 */
export function readRetryRounds(perRound: Record<string, RetryRound> | null | undefined) {
  const rounds = Object.entries(perRound ?? {}).sort(([a], [b]) => Number(a) - Number(b))
  return rounds.map(([round, { recovered }], i) => {
    const attempted = rounds.slice(i).reduce((total, [, later]) => total + later.attempted, 0)
    return { round, attempted, recovered, stillFailed: attempted - recovered }
  })
}
