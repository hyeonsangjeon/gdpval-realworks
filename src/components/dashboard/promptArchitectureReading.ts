/**
 * Why the part "What the model was told" has nothing to show. A blank would
 * read as a run that was told nothing, and that is never what happened: either
 * the file did not load, or it has no entry for the run.
 *
 * Without imports, so that a test can run it:
 * scripts/__tests__/a-prompt-architecture-that-never-loaded-is-not-an-empty-panel.test.mjs
 */

/**
 * `recorded`     — an entry for this experiment was published and can be drawn.
 * `loading`      — the index has not come back yet; nothing is known.
 * `unreadable`   — the request for the index failed; nothing is known.
 * `not_recorded` — the index loaded and carries no entry for this experiment.
 */
export type PromptArchitectureState = 'recorded' | 'loading' | 'unreadable' | 'not_recorded'

export interface PromptArchitectureReading {
  state: PromptArchitectureState
  /** Empty only in the `recorded` state. */
  title: string
  /** Empty only in the `recorded` state. */
  detail: string
}

/** Where an entry would have come from, named so a reader can go and look. */
export const PROMPT_ARCHITECTURE_SOURCE = 'scripts/aggregate-experiments.mjs'

export function readPromptArchitecture(input: {
  hasPrompt: boolean
  loading: boolean
  error: string | null | undefined
  shortId: string | null | undefined
}): PromptArchitectureReading {
  if (input.hasPrompt) return { state: 'recorded', title: '', detail: '' }

  const named = input.shortId?.trim() ? input.shortId.trim() : 'this run'

  if (input.error) {
    return {
      state: 'unreadable',
      title: 'The instructions could not be loaded',
      detail:
        `The file generated/prompt-architecture.json did not load (${input.error}). ` +
        `This does not mean that ${named} had no instructions. Please reload the page.`,
    }
  }
  if (input.loading) {
    return { state: 'loading', title: 'Loading the instructions', detail: 'The file has not come back yet.' }
  }
  return {
    state: 'not_recorded',
    title: 'The instructions are not on record here',
    detail:
      `Our program ${PROMPT_ARCHITECTURE_SOURCE} did not read the settings of ${named}. ` +
      'This does not mean that the run had no instructions.',
  }
}
