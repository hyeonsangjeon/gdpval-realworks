/** The few sums that the build scripts and the pages both need. Plain JavaScript, so that both can read it. The types are in numbers.d.ts. */
export const sum = (list, of = (one) => one) => list.reduce((all, one) => all + of(one), 0)
export const mean = (list) => sum(list) / list.length
/** The one in the middle, or halfway between the two in the middle. */
export function middle(list) {
  const sorted = [...list].sort((a, b) => a - b)
  const half = sorted.length >> 1
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2
}
