/** A sector by its first words, for an axis that has no room for "Professional, Scientific, and Technical Services". */
export const shortSector = (name: string) => name.split(/,| and /)[0]
