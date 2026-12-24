/**
 * The public repositories the notes take records from, each at the commit the
 * records were read at. scripts/note-charts/extracts.mjs reads the commits
 * here, so a link on a page and the numbers above it are of one version. One
 * line each, as they are: that script finds them by their shape.
 */
export const repositories = {
  'gdpval-realworks': '9eeee47483a48dc054187f43ba8837211ca06793',
  'when-reasoning-pays-off': '3bca30bc69486e712c86714bb57c66434ee88341',
  'prompt-compression-billing-bench': '77ee999b83c601ee1959eeebdcac11bb2e998723',
  'tune-shrink-serve': 'afe44ec63f2b1de0d8d93ecf2d2e6a5c97628f23',
} as const

export type RepositoryId = keyof typeof repositories

/** A repository at its commit, or a folder of it. */
export const repositoryHref = (id: RepositoryId, folder = '') => `https://github.com/hyeonsangjeon/${id}/tree/${repositories[id]}${folder && `/${folder}`}`
