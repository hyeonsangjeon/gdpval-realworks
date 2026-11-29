export const LEGACY_MISSING_PROVENANCE: 'legacy-missing'
export const UNVERIFIED_PROVENANCE_LABEL: string
export const UNVERIFIED_PROVENANCE_DESCRIPTION: string
export function hasUnverifiedRouteProvenance(
	status: string | null | undefined,
): boolean
export const GHCP_EXPERIMENT_IDS: readonly string[]
export const GHCP_EXPERIMENT_ID_PATTERN: RegExp
export const GHCP_ROUTE_PROVENANCE_LABEL: string
export const GHCP_ROUTE_PROVENANCE_HEADLINE: string
export const GHCP_ROUTE_PROVENANCE_DESCRIPTION: string
export function isGhcpRouteExperiment(
	experimentId: string | null | undefined,
): boolean
export interface RouteProvenanceNotice {
	kind: 'ghcp-route' | 'unverified'
	label: string
	description: string
}
export function routeProvenanceNotice(
	status: string | null | undefined,
	experimentId: string | null | undefined,
): RouteProvenanceNotice | null
