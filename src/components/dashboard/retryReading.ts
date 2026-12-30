/**
 * How many retried tasks a run got back, over every retry round and round by round.
 *
 * `recovery_stats.resume_rounds.per_round` holds one entry per round, and in a
 * run with two rounds the first entry lists just the tasks that round fixed.
 * Reading round 1 alone therefore said "Recovered 100%" and "Still Failed 0"
 * for 19 of the 22 published runs that retried anything, beside 1 to 39 tasks
 * that did not succeed in the end (exp004: 52 of 72 got back, 20 lost).
 *
 * Import-free, so the tests can load it with esbuild.
 */
export interface RetryRound {
  attempted: number
  recovered: number
  still_failed: number
}

export interface RetryReading {
  retried: number
  recovered: number
  stillFailed: number
  /** Share of the retried tasks that were got back, 0 to 100. */
  recoveredPct: number
}

/** Null when the run recorded no retry round, which is not the same as 0 got back. */
export function readRetries(perRound: Record<string, RetryRound> | null | undefined): RetryReading | null {
  const rounds = Object.values(perRound ?? {})
  const sum = (field: keyof RetryRound) => rounds.reduce((total, round) => total + (round[field] ?? 0), 0)
  const retried = sum('attempted')
  if (retried === 0) return null
  const recovered = sum('recovered')
  return { retried, recovered, stillFailed: retried - recovered, recoveredPct: (recovered / retried) * 100 }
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
