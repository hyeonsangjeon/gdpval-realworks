import { useGenerated } from './useGenerated'
import { readResults } from '../components/results/readResults'

/** The data of the first screen: one small file, built from the published grades. */
export function useResults() {
  const { data: results, error } = useGenerated('results.json', readResults)
  return { results, error }
}
