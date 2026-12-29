/**
 * How many retried tasks a run got back, counted over every retry round.
 *
 * `recovery_stats.resume_rounds.per_round` holds one entry per round, and in a
 * run with two rounds the first entry lists just the tasks that round fixed.
 * Reading round 1 alone therefore said "Recovered 100%" and "Still Failed 0"
 * for 19 of the 22 published runs that retried anything, beside 1 to 20 tasks
 * that did fail in the end (exp004: 52 of 72 got back, 20 lost).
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
