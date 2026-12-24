import type { NoteLanguage } from '../language'
import type { Wording } from '../wording'
import * as korean from '../ko/charts/shared'
import * as english from '../en/charts/shared'

export type ChartText = Wording<typeof korean.chart>
export const chartText: Record<NoteLanguage, ChartText> = { ko: korean.chart, en: english.chart }
