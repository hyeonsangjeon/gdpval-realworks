/** A sector by its first words, for an axis that has no room for "Professional, Scientific, and Technical Services". */
export const shortSector = (name: string) => name.split(/,| and /)[0]

/** The names that the first page and the page of a grading use, as `scripts/aggregate-results.mjs` writes them. */
const IN_SHORT: Record<string, string> = {
  'Finance and Insurance': 'Finance',
  'Health Care and Social Assistance': 'Health care',
  'Professional, Scientific, and Technical Services': 'Professional services',
  'Real Estate and Rental and Leasing': 'Real estate',
  'Retail Trade': 'Retail',
  'Wholesale Trade': 'Wholesale',
}
export const sectorInShort = (name: string) => IN_SHORT[name] ?? name
