export function scoreBasisNote(grade: {
	summary?: { avg_score_pct?: number | null; graded_tasks?: number; total_tasks?: number } | null
	tasks?: ReadonlyArray<{ error?: unknown; reached_judge?: boolean }> | null
}): string | null
export function sharedTaskSetNotes(
	grades: ReadonlyArray<{
		id: string
		experiment_id?: string
		tasks?: ReadonlyArray<{ task_id: string; error?: unknown }> | null
	}>,
): Map<string, string>
interface CardWithTasks {
	id: string
	experiment_id: string
	inference_model: string | null
	tasks?: ReadonlyArray<{ task_id: string }> | null
	composite?: { parts: ReadonlyArray<{ grade_id: string }> } | null
}
export function foldedPartnerNotes(
	visible: ReadonlyArray<CardWithTasks>,
	all: ReadonlyArray<CardWithTasks>,
): Map<string, string>
export function answerKeyNote(experimentId: string | null | undefined): {
	tasks: string[]
	short: string
	card: string
	text: string
	link: { label: string; href: string }
} | null

export function averageOverAll(grade: {
	summary?: { avg_score_pct?: number | null; graded_tasks?: number; total_tasks?: number } | null
	tasks?: ReadonlyArray<{ error?: unknown; avg_score?: number | null; pct_exact?: number | null }> | null
}): number | null
export function countsEveryTask(grade: Parameters<typeof averageOverAll>[0]): boolean
