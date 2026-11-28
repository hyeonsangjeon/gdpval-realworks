export const OFFICIAL_TASK_COUNT: 220
export const HIDDEN_DIAGNOSTIC_EXPERIMENT_IDS: ReadonlySet<string>
export function isHiddenDiagnosticExperimentId(value: string | null | undefined): boolean
export function isSmokeExperimentId(value: string | null | undefined): boolean

interface GradeCoverageScope {
	coverage?: {
		grade_tasks?: number
		corpus_tasks?: number | null
		is_partial_corpus?: boolean
	} | null
}

export function isPartialCorpusGrade(grade: GradeCoverageScope | null | undefined): boolean

export const OFFICIAL_GRADE_IDS: ReadonlySet<string>
export const SUPERSEDED_GRADE_IDS: ReadonlySet<string>
export function isOfficialGradeId(id: string | null | undefined): boolean
export function isSupersededGradeId(id: string | null | undefined): boolean
export const COMPOSED_PART_GRADE_IDS: ReadonlyMap<string, string>
export function isComposedPartGradeId(id: string | null | undefined): boolean
export function composedEntryOfGradeId(id: string | null | undefined): string | null
export function gradesForAggregate<T extends { id: string }>(grades: T[]): T[]

interface DashboardExperimentScope {
	short_id: string
	experiment_name: string
	total_tasks: number
	report_scope: string
}

interface DashboardReportScope {
	short_id: string
}

export function isHiddenOfficialExperiment(
	experiment: Pick<DashboardExperimentScope, 'short_id' | 'experiment_name' | 'total_tasks'>,
): boolean
export function filterDashboardExperiments<T extends DashboardExperimentScope>(
	experiments: T[],
	options?: { debug?: boolean; demoMode?: boolean },
): T[]
export function filterDashboardReports<T extends DashboardReportScope>(
	reports: T[],
	visibleExperimentIds: string[],
): T[]
export function getDashboardDisplayData<
	E extends DashboardExperimentScope,
	R extends DashboardReportScope,
>(
	experiments: E[],
	reports: R[],
	options?: { debug?: boolean; demoMode?: boolean },
): { experiments: E[]; reports: R[] }
