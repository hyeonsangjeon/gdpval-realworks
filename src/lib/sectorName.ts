/** A sector by its first words, for an axis that has no room for "Professional, Scientific, and Technical Services". */
export const shortSector = (name: string) => name.split(/,| and /)[0]

/** The names of the sectors as the first page writes them. The list there is made by scripts/aggregate-results.mjs, and a test holds the two together. */
export const SECTORS: Record<string, string> = {
  'Finance and Insurance': 'Finance',
  'Health Care and Social Assistance': 'Health care',
  'Professional, Scientific, and Technical Services': 'Professional services',
  'Real Estate and Rental and Leasing': 'Real estate',
  'Retail Trade': 'Retail',
  'Wholesale Trade': 'Wholesale',
}
export const sectorOf = (name: string) => SECTORS[name] ?? name
