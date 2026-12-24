/** '2026-05-18' as English prose writes a date: 'May 18'. */
export const monthDay = (isoDate: string) => new Date(`${isoDate.slice(0, 10)}T00:00:00Z`)
  .toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })

/** '2027-01' as 'January 2027' */
export const monthAndYear = (month: string) => new Date(`${month}-01T00:00:00Z`)
  .toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** A report duration such as '501m 32s' in hours and minutes: '8 h 21 min'. */
export const hoursAndMinutes = (duration: string) => {
  const minutes = Number.parseInt(duration, 10)
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

/** The same duration with its own units: '501 min 32 s'. */
export const minutesAndSeconds = (duration: string) => duration.replace('m', ' min').replace('s', ' s')

/** 'one, two and three' */
export const listed = (parts: readonly string[]) => (
  parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts.join('')
)
