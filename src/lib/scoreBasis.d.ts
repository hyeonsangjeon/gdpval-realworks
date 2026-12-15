export function scoreBasisNote(grade: {
	summary?: { avg_score_pct?: number | null; graded_tasks?: number; total_tasks?: number } | null
	tasks?: ReadonlyArray<{ error?: unknown; reached_judge?: boolean }> | null
}): string | null
export function sharedTaskSetNotes(
	grades: ReadonlyArray<{
		id: string
		tasks?: ReadonlyArray<{ task_id: string; error?: unknown }> | null
	}>,
): Map<string, string>
