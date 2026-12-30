// Small formatting helpers shared by the dashboard's diagnostic UI.

/** Format a 0–1 ratio (or already-pct number) as "NN.N%". */
export function fmtPct(v: number | null | undefined): string {
  if (v == null || Number.isNaN(v)) return '—'
  const num = v <= 1 ? v * 100 : v
  return `${num.toFixed(1)}%`
}

/** Seconds in words: "40 s", "12 min", "17 h 46 min". */
export function fmtLatency(sec: number | null | undefined): string {
  if (sec == null || Number.isNaN(sec) || sec <= 0) return '—'
  if (sec < 60) return `${sec.toFixed(0)} s`
  const minutes = Math.round(sec / 60)
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

/**
 * An ISO timestamp as `YYYY-MM-DD HH:MM:SS UTC`, the same in every browser.
 *
 * `toLocaleString()` with no locale printed the viewer's own date format, time
 * zone and language, so a Korean browser showed a Korean date on an English
 * page. A value that is not a date is shown as it arrived rather than as
 * `Invalid Date`, and never reaches `toISOString`, which would throw on it.
 */
export function fmtUtcTimestamp(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return `${date.toISOString().slice(0, 19).replace('T', ' ')} UTC`
}
