/** What a run left about a task that ended without an answer. */
interface Left { error?: string | null; error_category?: string | null; error_type?: string | null }

export const REASONS: readonly { id: string; name: string; words: Readonly<Record<string, string>> }[]
export function wordOf(record: Left): string
export function isNewWord(word: string): boolean
export function placeOf(word: string): { reason: number; said: string }
export function recordedWord(record: Left): string | null
export function reasonFor(record: Left): { name: string; said: string }
