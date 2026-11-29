/**
 * gradeProvenance — route-provenance labelling for published grades.
 *
 * A grade carries `source_azure_ai_provenance_status`, which records how the
 * inference run it scored proved which Azure AI routes produced the
 * deliverables. Only `legacy-missing` is a gap: that run predates
 * `inference_provenance.json`, and the sidecar cannot be written after the fact
 * without inventing the prepared fingerprint and the route list.
 *
 * Step 8 still publishes such a run when its config pins the complete corpus,
 * because the judge reads deliverables, rubric, and prompts — never the
 * inference routes. The missing sidecar is a hole in the audit trail, not in
 * what was graded. That is exactly why the dashboard has to say so out loud:
 * a `final` grade with an unverifiable source would otherwise look identical to
 * one whose routes were checked.
 *
 * Every other value renders nothing — `runtime-verified` and
 * `verified-sidecar` are proven, `local-runtime` never involved a remote route,
 * and `null` is what grades produced before the field existed carry.
 *
 * GitHub Copilot (GHCP) experiments are the exception to that copy. Their solve
 * ran through GitHub Copilot's agent host, so there is no Azure AI deployment
 * to verify and no Azure price to show: the grade reaches step 8 through the
 * same `legacy-missing` route, but "which Azure AI deployments produced these
 * deliverables" is the wrong question for it. `routeProvenanceNotice` picks
 * the curated GHCP copy for those experiment ids instead, but only while the
 * status is `legacy-missing` or `null`: a proven status is never relabelled.
 */

/** The one status that means the source run's routes cannot be verified. */
export const LEGACY_MISSING_PROVENANCE = 'legacy-missing'

/** Compact badge text, sized for a grade card's badge row. */
export const UNVERIFIED_PROVENANCE_LABEL = 'UNVERIFIED PROVENANCE'

/** Shared copy for the badge tooltip and the detail-page banner. */
export const UNVERIFIED_PROVENANCE_DESCRIPTION =
  'Scores are complete, but the inference run predates the route provenance ' +
  'sidecar — which Azure AI deployments produced these deliverables cannot be ' +
  'verified from the record.'

/** True when the graded source has no verifiable Azure AI route provenance. */
export function hasUnverifiedRouteProvenance(status) {
  return status === LEGACY_MISSING_PROVENANCE
}

/**
 * Experiment ids whose solve ran through GitHub Copilot rather than an Azure AI
 * deployment. Ids are matched exactly; `GHCP_EXPERIMENT_ID_PATTERN` covers the
 * naming convention for later GHCP experiments.
 */
export const GHCP_EXPERIMENT_IDS = Object.freeze(['exp043_ghcp_fixed5'])

/**
 * The naming convention a GHCP experiment id follows (`exp043_ghcp_fixed5`):
 * `exp<number>_ghcp_` at the start of the id, never `_ghcp_` anywhere in it.
 */
export const GHCP_EXPERIMENT_ID_PATTERN = /^exp\d+_ghcp_/

/** Compact badge text for a GHCP experiment's grade card. */
export const GHCP_ROUTE_PROVENANCE_LABEL =
  'GITHUB COPILOT ROUTE — not an Azure AI deployment'

/** Sentence-form lead for the detail-page banner (the badge text is uppercase). */
export const GHCP_ROUTE_PROVENANCE_HEADLINE =
  'Solved through GitHub Copilot, not an Azure AI deployment.'

/** Shared copy for the GHCP badge tooltip and the detail-page banner. */
export const GHCP_ROUTE_PROVENANCE_DESCRIPTION =
  "The solve ran through GitHub Copilot's agent host, not an Azure AI " +
  "deployment, so there is no Azure AI route to verify. The solve's USD cost " +
  'is not available; only the tokens GitHub Copilot reported for the solve ' +
  'were recorded.'

/** True when the experiment id names a GitHub Copilot (GHCP) route. */
export function isGhcpRouteExperiment(experimentId) {
  if (typeof experimentId !== 'string' || experimentId === '') return false
  return (
    GHCP_EXPERIMENT_IDS.includes(experimentId) ||
    GHCP_EXPERIMENT_ID_PATTERN.test(experimentId)
  )
}

/**
 * What a grade card or detail page should say about route provenance, or
 * `null` when it should say nothing.
 *
 * A GHCP experiment gets the GHCP notice when its status is `legacy-missing`
 * or `null` (no Azure AI route was recorded). Any other status, such as
 * `runtime-verified` or `verified-sidecar`, keeps its usual treatment, so a
 * proven route is never relabelled. Every other experiment gets the
 * unverified notice only for `legacy-missing`.
 */
export function routeProvenanceNotice(status, experimentId) {
  const noRecordedRoute = status == null || hasUnverifiedRouteProvenance(status)
  if (noRecordedRoute && isGhcpRouteExperiment(experimentId)) {
    return {
      kind: 'ghcp-route',
      label: GHCP_ROUTE_PROVENANCE_LABEL,
      description: GHCP_ROUTE_PROVENANCE_DESCRIPTION,
    }
  }
  if (hasUnverifiedRouteProvenance(status)) {
    return {
      kind: 'unverified',
      label: UNVERIFIED_PROVENANCE_LABEL,
      description: UNVERIFIED_PROVENANCE_DESCRIPTION,
    }
  }
  return null
}
