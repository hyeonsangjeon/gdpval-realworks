// Unit tests for src/lib/gradeProvenance.js and its wiring into the dashboard.
//
// The audit gap this closes: step8 publishes a `final` grade whose source
// inference run predates `inference_provenance.json`, and the aggregator
// carries `source_azure_ai_provenance_status` onto the projection — but until
// this module existed nothing in `src/` read that field, so the grade rendered
// exactly like one whose routes were verified.
//
// Run:
//   node --test scripts/__tests__/grade-provenance.test.mjs

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { isPublishableGrade, processGradesFile } from '../aggregate-grades.mjs';
import {
  GHCP_EXPERIMENT_IDS,
  GHCP_ROUTE_PROVENANCE_DESCRIPTION,
  GHCP_ROUTE_PROVENANCE_HEADLINE,
  GHCP_ROUTE_PROVENANCE_LABEL,
  hasUnverifiedRouteProvenance,
  isGhcpRouteExperiment,
  LEGACY_MISSING_PROVENANCE,
  routeProvenanceNotice,
  UNVERIFIED_PROVENANCE_DESCRIPTION,
  UNVERIFIED_PROVENANCE_LABEL,
} from '../../src/lib/gradeProvenance.js';

/** A minimal publishable v1 grade payload, as step8 writes it. */
function gradePayload(overrides = {}) {
  return {
    schema_version: '1.0',
    run_status: 'final',
    experiment_id: 'exp-legacy',
    inference_model: 'gpt-5.2-chat',
    judge: { model: 'gpt-5.6-sol' },
    summary: {
      total_tasks: 1,
      graded_tasks: 1,
      error_tasks: 0,
      // Schema 1.3 rejects a payload that omits any of these six, and every
      // published 1.0-1.2 file carries them; this fixture is about provenance
      // badging, so it just needs a headline that could exist.
      openai_compat: {
        avg_score_pct: 50,
        ci_pct: 4.2,
        perfect_count: 0,
        partial_count: 1,
        zero_count: 0,
        inconsistent_count: 0,
      },
      wow: {},
    },
    tasks: [{ task_id: 't1', pct: 50, error: null }],
    ...overrides,
  };
}

test('only a missing route sidecar is badged', () => {
  assert.equal(hasUnverifiedRouteProvenance(LEGACY_MISSING_PROVENANCE), true);
  assert.equal(LEGACY_MISSING_PROVENANCE, 'legacy-missing');
});

test('proven, local, and absent provenance render nothing', () => {
  // The first three are the remaining `grade.schema.json` enum members; `null`
  // is what every grade written before the field existed carries, and
  // `undefined` is what a caller reading an older projection object gets.
  for (const status of [
    'runtime-verified',
    'verified-sidecar',
    'local-runtime',
    null,
    undefined,
  ]) {
    assert.equal(hasUnverifiedRouteProvenance(status), false);
  }
});

test('badge copy is non-empty and names the gap it warns about', () => {
  assert.match(UNVERIFIED_PROVENANCE_LABEL, /\S/);
  assert.match(UNVERIFIED_PROVENANCE_DESCRIPTION, /provenance/i);
  // Two gradings of exp003 say it, and in the older one five tasks have no score.
  assert.doesNotMatch(UNVERIFIED_PROVENANCE_DESCRIPTION, /every task|complete/i);
});

test('a published legacy-provenance grade reaches the badge through the aggregator', () => {
  const projected = processGradesFile(
    'legacy.json',
    gradePayload({ source_azure_ai_provenance_status: 'legacy-missing' }),
  );

  // Publishable and badged are independent: the run graded its complete corpus,
  // so it is not demoted to diagnostic — it is labelled instead.
  assert.equal(isPublishableGrade(projected), true);
  assert.equal(
    hasUnverifiedRouteProvenance(projected.source_azure_ai_provenance_status),
    true,
  );
});

test('a sidecar-backed grade reaches the dashboard unbadged', () => {
  const projected = processGradesFile('sidecar.json', gradePayload());

  assert.equal(isPublishableGrade(projected), true);
  assert.equal(
    hasUnverifiedRouteProvenance(projected.source_azure_ai_provenance_status),
    false,
  );
});

test('every grade render site reads the shared predicate, not a bare literal', async () => {
  // Two components surface `legacy_dummy` today (a third, GradesSummary.tsx,
  // was deleted as unused on 2026-12-15); each must surface this too, and none
  // may re-spell the status string, or a future rename to the enum would
  // silently stop badging one of them.
  const sites = [
    'src/pages/GradeDetail.tsx',
    'src/components/dashboard/GradingAnalysisView.tsx',
  ];

  for (const site of sites) {
    const source = await readFile(new URL(`../../${site}`, import.meta.url), 'utf8');
    assert.match(
      source,
      /source_azure_ai_provenance_status/,
      `${site} does not read the provenance status`,
    );
    assert.doesNotMatch(
      source,
      /['"]legacy-missing['"]/,
      `${site} hardcodes the status literal instead of using gradeProvenance`,
    );
  }
});

// GitHub Copilot (GHCP) experiments. Their solve ran through GitHub Copilot's
// agent host, so the grade reaches step 8 as `legacy-missing`, but the stock
// copy ("which Azure AI deployments produced these deliverables") asks a
// question that does not apply. They get a curated label instead.

test('GHCP experiment ids are recognised by allowlist and by naming convention', () => {
  assert.ok(GHCP_EXPERIMENT_IDS.includes('exp043_ghcp_fixed5'));
  for (const id of ['exp043_ghcp_fixed5', 'exp050_ghcp_full220']) {
    assert.equal(isGhcpRouteExperiment(id), true, id);
  }
  for (const id of [
    'exp036_sol_fixed5',
    'exp042_sol_full220',
    'exp003_GPT52Chat_baseline_runner_exec',
    'ghcp_fixed5',
    'exp043ghcpfixed5',
    // The convention is anchored: `_ghcp_` in the middle of an id is not GHCP.
    'exp051_codex_ghcp_retry',
    'exp044_foundry_vs_ghcp_fixed5',
    'xexp043_ghcp_fixed5',
    'expA_ghcp_fixed5',
    '',
    null,
    undefined,
  ]) {
    assert.equal(isGhcpRouteExperiment(id), false, String(id));
  }
});

test('a GHCP grade gets the GitHub Copilot notice, never the Azure AI one', () => {
  for (const status of [LEGACY_MISSING_PROVENANCE, null, undefined]) {
    const notice = routeProvenanceNotice(status, 'exp043_ghcp_fixed5');
    assert.deepEqual(notice, {
      kind: 'ghcp-route',
      label: GHCP_ROUTE_PROVENANCE_LABEL,
      description: GHCP_ROUTE_PROVENANCE_DESCRIPTION,
    });
    assert.notEqual(notice.description, UNVERIFIED_PROVENANCE_DESCRIPTION);
  }
});

test('a verified status on a GHCP-named experiment keeps its verified treatment', () => {
  // A proven Azure AI route is never relabelled as a GitHub Copilot route:
  // verified statuses render no notice, exactly as for any other experiment.
  for (const status of ['runtime-verified', 'verified-sidecar', 'local-runtime']) {
    for (const id of ['exp043_ghcp_fixed5', 'exp050_ghcp_full220']) {
      assert.equal(routeProvenanceNotice(status, id), null, `${status} ${id}`);
      assert.equal(
        routeProvenanceNotice(status, id),
        routeProvenanceNotice(status, 'exp036_sol_fixed5'),
        `${status} ${id}`,
      );
    }
  }
  // A mid-string `_ghcp_` id with legacy-missing gets the stock Azure AI copy.
  assert.equal(
    routeProvenanceNotice(LEGACY_MISSING_PROVENANCE, 'exp044_foundry_vs_ghcp_fixed5').kind,
    'unverified',
  );
});

test('non-GHCP grades keep the existing notice behaviour', () => {
  assert.deepEqual(routeProvenanceNotice(LEGACY_MISSING_PROVENANCE, 'exp003_x'), {
    kind: 'unverified',
    label: UNVERIFIED_PROVENANCE_LABEL,
    description: UNVERIFIED_PROVENANCE_DESCRIPTION,
  });
  for (const status of ['runtime-verified', 'verified-sidecar', 'local-runtime', null, undefined]) {
    assert.equal(routeProvenanceNotice(status, 'exp036_sol_fixed5'), null);
  }
  // A grade with no experiment id falls back to the status alone.
  assert.equal(routeProvenanceNotice(LEGACY_MISSING_PROVENANCE, null).kind, 'unverified');
  assert.equal(routeProvenanceNotice(null, undefined), null);
});

test('GHCP copy is English and says what the route is and that USD is not available', () => {
  assert.equal(
    GHCP_ROUTE_PROVENANCE_LABEL,
    'GITHUB COPILOT ROUTE — not an Azure AI deployment',
  );
  assert.match(GHCP_ROUTE_PROVENANCE_DESCRIPTION, /GitHub Copilot's agent host/);
  assert.match(
    GHCP_ROUTE_PROVENANCE_DESCRIPTION,
    /The solve's USD cost is not available; only the tokens GitHub Copilot reported for the solve were recorded\./,
  );
  assert.doesNotMatch(GHCP_ROUTE_PROVENANCE_DESCRIPTION, /this run/);
  // The detail banner leads with a sentence, not the uppercase badge text.
  assert.equal(
    GHCP_ROUTE_PROVENANCE_HEADLINE,
    'Solved through GitHub Copilot, not an Azure AI deployment.',
  );
  assert.notEqual(GHCP_ROUTE_PROVENANCE_HEADLINE, GHCP_ROUTE_PROVENANCE_LABEL);
  assert.doesNotMatch(GHCP_ROUTE_PROVENANCE_DESCRIPTION, /which Azure AI deployments/);
  for (const copy of [
    GHCP_ROUTE_PROVENANCE_LABEL,
    GHCP_ROUTE_PROVENANCE_HEADLINE,
    GHCP_ROUTE_PROVENANCE_DESCRIPTION,
  ]) {
    assert.doesNotMatch(copy, /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/);
  }
});

test('a published GHCP grade reaches the GHCP notice through the aggregator', () => {
  const projected = processGradesFile(
    'exp043.json',
    gradePayload({
      experiment_id: 'exp043_ghcp_fixed5',
      source_azure_ai_provenance_status: 'legacy-missing',
    }),
  );

  assert.equal(isPublishableGrade(projected), true);
  assert.equal(projected.experiment_id, 'exp043_ghcp_fixed5');
  assert.equal(
    routeProvenanceNotice(
      projected.source_azure_ai_provenance_status,
      projected.experiment_id,
    ).kind,
    'ghcp-route',
  );
});

test('every grade render site passes the experiment id to the notice', async () => {
  // The badge picks the GHCP copy from the experiment id; a site that forgets
  // to pass it would show the Azure AI copy on a GitHub Copilot row.
  const badgeSites = [
    'src/components/dashboard/GradingAnalysisView.tsx',
  ];
  for (const site of badgeSites) {
    const source = await readFile(new URL(`../../${site}`, import.meta.url), 'utf8');
    assert.match(
      source,
      /<ProvenanceBadge[^>]*experimentId=\{grade\.experiment_id\}/s,
      `${site} does not pass experimentId to ProvenanceBadge`,
    );
  }

  const detail = await readFile(
    new URL('../../src/pages/GradeDetail.tsx', import.meta.url),
    'utf8',
  );
  assert.match(
    detail,
    /routeProvenanceNotice\(\s*grade\.source_azure_ai_provenance_status,\s*grade\.experiment_id,?\s*\)/,
    'GradeDetail.tsx does not resolve the notice from the experiment id',
  );
  assert.match(detail, /\{GHCP_ROUTE_PROVENANCE_HEADLINE\}/);
  assert.doesNotMatch(detail, /\{provenanceNotice\.label\}\./);

  const badge = await readFile(
    new URL('../../src/components/ProvenanceBadge.tsx', import.meta.url),
    'utf8',
  );
  assert.match(badge, /routeProvenanceNotice\(status, experimentId\)/);
});
