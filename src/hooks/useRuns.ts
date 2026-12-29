import { useGenerated } from './useGenerated'
import { readRuns } from '../components/runs/readRuns'

/** The list of runs: one small file, built from the reports and the published grades. Asked for once `wanted`. */
export function useRuns(wanted: boolean) {
  const { data: list, error } = useGenerated(wanted ? 'runs.json' : null, readRuns)
  return { list, error }
}
