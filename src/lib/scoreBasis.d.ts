export function scoreBasisNote(grade: {
	summary?: { avg_score_pct?: number | null; graded_tasks?: number; total_tasks?: number } | null
	tasks?: ReadonlyArray<{ error?: unknown; reached_judge?: boolean; outcome?: string }> | null
}): string | null
export function isUnreadZero(task: { error?: unknown; reached_judge?: boolean; outcome?: string }): boolean
export function answerKeyNote(experimentId: string | null | undefined): {
	tasks: string[]
	short: string
	card: string
	text: string
	/** What the first page says beside this run's average, where the rules of the run ask for it. */
	beside?: string
	/** What stands in the same sentence as a gap between this run and another, where the rules of the run ask for it. */
	gap?: string
	/** Of how many tasks the key was closed, where that is not so for all or none. */
	closed?: number
	link: { label: string; href: string }
} | null

export function averageOverAll(grade: {
	summary?: { avg_score_pct?: number | null; graded_tasks?: number; total_tasks?: number } | null
	tasks?: ReadonlyArray<{ error?: unknown; avg_score?: number | null; pct_exact?: number | null }> | null
}): number | null
export function countsEveryTask(grade: Parameters<typeof averageOverAll>[0]): boolean
