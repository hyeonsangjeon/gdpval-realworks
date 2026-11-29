// Unit tests for scripts/cost-receipt.mjs
//
// This module is a mirror of batch-runner/core/cost_projection.py, so the
// cases below deliberately use the same amounts as tests/test_cost_projection.py:
// if the two implementations ever drift, one of these numbers moves and the
// other does not.
//
// Run:
//   node --test scripts/__tests__/cost-receipt.test.mjs

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COST_RECEIPT_SCHEMA_VERSION,
  ESTIMATE_BASIS,
  projectCostLedgerReference,
  projectCostReceipt,
  projectCostSummaries,
  projectCostSummary,
  summarizeCostReceipts,
} from '../cost-receipt.mjs';

/**
 * One receipt line in the shape batch-runner/core/cost_receipts.py writes it.
 *
 * Note what is *not* here: no `estimated_cost_usd`. The producer puts an
 * estimate on the receipt and nowhere else, so a line only ever reports what
 * was confirmed.
 */
function component(overrides = {}) {
  return {
    name: 'generation',
    stage: 'generation',
    retry_kind: 'none',
    status: 'complete',
    known_cost_usd: 0.25,
    model_calls: 3,
    usage: { input_tokens: 1200 },
    missing_reasons: [],
    ...overrides,
  };
}

function receipt(overrides = {}) {
  return {
    schema_version: COST_RECEIPT_SCHEMA_VERSION,
    currency: 'USD',
    status: 'complete',
    estimated_cost_usd: 0.25,
    known_cost_usd: 0.25,
    model_cost_usd: 0.2,
    runtime_cost_usd: 0.05,
    model_calls: 3,
    usage: { input_tokens: 1200, output_tokens: 400 },
    components: [component()],
    price_table_sha256: 'a'.repeat(64),
    missing_reasons: [],
    ...overrides,
  };
}

/**
 * A receipt with no amount, in the shape the producer actually writes.
 *
 * cost_receipts.py fills every money field on every status, so an
 * `unavailable` receipt arrives carrying `0.0` rather than `null`. A test that
 * passed `null` here would go green against a payload that never occurs, and
 * the placeholder zero would reach the screen as `$0.0000`.
 */
function unmeasured(status, overrides = {}) {
  return receipt({
    status,
    estimated_cost_usd: null,
    known_cost_usd: 0,
    model_cost_usd: 0,
    runtime_cost_usd: 0,
    components: [],
    missing_reasons: status === 'not_run' ? [] : ['usage_absent'],
    ...overrides,
  });
}

function row(projected, { succeeded = true } = {}) {
  return { receipt: projected, succeeded };
}

// ── Receipt projection ────────────────────────────────────────────────────

test('an absent receipt projects to null, never to zero', () => {
  assert.equal(projectCostReceipt(null), null);
  assert.equal(projectCostReceipt(undefined), null);
});

test('a complete receipt round-trips without inventing fields', () => {
  const projected = projectCostReceipt(receipt());
  assert.equal(projected.status, 'complete');
  assert.equal(projected.known_cost_usd, 0.25);
  // The producer's schema is closed (`additionalProperties: false`), so the
  // estimate-basis disclaimer rides on the summary this module builds, never on
  // a receipt this module merely relays.
  assert.equal('estimate_basis' in projected, false);
});

test('a component keeps its stage and retry kind', () => {
  const projected = projectCostReceipt(receipt({
    components: [component({ name: 'retry', stage: 'self_qa', retry_kind: 'semantic' })],
  }));
  // Which stage a retry belonged to is what makes the charge readable. The
  // displayed label collapses it; the record must not.
  assert.deepEqual(projected.components[0], {
    name: 'retry',
    stage: 'self_qa',
    retry_kind: 'semantic',
    status: 'complete',
    known_cost_usd: 0.25,
    model_calls: 3,
    usage: { input_tokens: 1200 },
    missing_reasons: [],
    // This line was written before identity was recorded. It reads back
    // unattributed rather than defaulted — the truthful answer, and the one
    // that keeps an old receipt from being credited to whatever ran last.
    provider: null,
    deployment: null,
    requested_model: null,
    resolved_model: null,
    api_version: null,
  });
});

test('a genuine zero is a complete receipt, not a missing one', () => {
  const projected = projectCostReceipt(receipt({
    estimated_cost_usd: 0,
    known_cost_usd: 0,
    model_cost_usd: 0,
    runtime_cost_usd: 0,
    components: [],
  }));
  assert.equal(projected.status, 'complete');
  assert.equal(projected.known_cost_usd, 0);
});

test('the placeholder zero of an unmeasured receipt becomes no record', () => {
  for (const status of ['unavailable', 'not_run']) {
    const projected = projectCostReceipt(unmeasured(status));
    assert.equal(projected.status, status);
    // Every money field arrived as 0. None of them survives as a number: a
    // receipt that recorded nothing must not read as a run that cost nothing.
    assert.equal(projected.known_cost_usd, null);
    assert.equal(projected.model_cost_usd, null);
    assert.equal(projected.runtime_cost_usd, null);
    assert.equal(projected.estimated_cost_usd, null);
  }
});

test('a partial receipt that confirmed nothing reports no floor', () => {
  const projected = projectCostReceipt(receipt({
    status: 'partial',
    estimated_cost_usd: null,
    known_cost_usd: 0,
    model_cost_usd: 0,
    runtime_cost_usd: 0,
    components: [component({ status: 'partial', known_cost_usd: 0 })],
    missing_reasons: ['price_missing'],
  }));
  // "At least $0" is true of every run ever made and tells the reader nothing.
  assert.equal(projected.known_cost_usd, null);
  assert.equal(projected.components[0].known_cost_usd, null);
});

test('a partial receipt keeps the part it did confirm', () => {
  const projected = projectCostReceipt(receipt({
    status: 'partial',
    estimated_cost_usd: null,
    known_cost_usd: 0.12,
    model_cost_usd: 0.12,
    runtime_cost_usd: 0,
    components: [component({ status: 'partial', known_cost_usd: 0.12 })],
    missing_reasons: ['runtime_cost_unpriced'],
  }));
  assert.equal(projected.known_cost_usd, 0.12);
  assert.equal(projected.runtime_cost_usd, null);
});

test('malformed receipts throw rather than reach the dashboard', () => {
  const cases = [
    [{ schema_version: 'cost-receipt-v2' }, /schema_version/],
    [{ currency: 'KRW' }, /denominated/],
    [{ status: 'unknown' }, /must be one of/],
    [
      { status: 'complete', estimated_cost_usd: null, known_cost_usd: null },
      /complete without an amount/,
    ],
    [
      { status: 'complete', missing_reasons: ['price_missing'] },
      /reports missing components/,
    ],
    [
      {
        status: 'partial',
        estimated_cost_usd: null,
        known_cost_usd: 0.1,
        missing_reasons: [],
      },
      /partial without a reason code/,
    ],
    [
      {
        status: 'unavailable',
        estimated_cost_usd: null,
        known_cost_usd: 0,
        model_cost_usd: 0,
        runtime_cost_usd: 0,
        components: [],
        missing_reasons: [],
      },
      /unavailable without a reason code/,
    ],
    // An estimate is the one thing only a complete receipt may name.
    [
      { status: 'partial', missing_reasons: ['price_missing'] },
      /partial but carries an estimate/,
    ],
    [
      {
        status: 'not_run',
        known_cost_usd: null,
        model_cost_usd: null,
        runtime_cost_usd: null,
        components: [],
        missing_reasons: [],
      },
      /not_run but carries an estimate/,
    ],
    // …and a non-zero amount under a status that recorded nothing is not a
    // placeholder, it is a receipt contradicting itself.
    [
      {
        status: 'not_run',
        estimated_cost_usd: null,
        known_cost_usd: 0.4,
        components: [],
        missing_reasons: [],
      },
      /is not_run but carries an amount/,
    ],
    [{ known_cost_usd: 0.9 }, /complete but its known amount differs/],
    [{ estimated_cost_usd: Infinity }, /finite/],
    [{ estimated_cost_usd: -1 }, /out of range/],
    [{ model_cost_usd: 0.9 }, /exceeds the known amount/],
    [{ missing_reasons: ['the price table was not loaded'] }, /reason codes only/],
    [{ usage: { 'Input Tokens': 5 } }, /invalid key/],
    [{ price_table_sha256: 'not-a-digest' }, /sha256/],
  ];
  for (const [overrides, message] of cases) {
    assert.throws(() => projectCostReceipt(receipt(overrides)), message);
  }
});

// ── Two bounds, because they are two quantities ───────────────────────────
test('an honest token total is not out of range', () => {
  // 21,688,749 input tokens across 2,337 marking calls is what one published
  // shard recorded — about nine thousand tokens of rubric and deliverable per
  // call. Both readers refused that figure while the calls behind it used two
  // hundredths of a percent of the same allowance, because one constant
  // bounded both fields and it had been sized for the smaller one.
  const projected = projectCostReceipt(receipt({
    model_calls: 2337,
    usage: { input_tokens: 21_688_749, output_tokens: 400 },
    components: [component({ model_calls: 2337, usage: { input_tokens: 21_688_749 } })],
  }));
  assert.equal(projected.model_calls, 2337);
  assert.equal(projected.usage.input_tokens, 21_688_749);
  assert.equal(projected.components[0].usage.input_tokens, 21_688_749);
});

test('the calls bound did not move when the token bound did', () => {
  // The half that could have gone unnoticed. Raising one shared constant would
  // have taken model_calls with it, and no published payload would have shown
  // it: real call counts are four thousand times under the bound either way.
  assert.doesNotThrow(() => projectCostReceipt(receipt({ model_calls: 10_000_000 })));
  assert.throws(
    () => projectCostReceipt(receipt({ model_calls: 10_000_001 })),
    /model_calls is out of range/,
  );
  assert.throws(
    () => projectCostReceipt(receipt({ model_calls: Number.MAX_SAFE_INTEGER })),
    /model_calls is out of range/,
  );
});

test('the token bound is where this reader stops agreeing with the file', () => {
  // Not a guess about how large a run gets — a property of the format. Above
  // MAX_SAFE_INTEGER a JSON integer does not survive JSON.parse: the file says
  // one number and this reader holds another, with Number.isInteger satisfied
  // the whole way, so nothing downstream would notice. The bound is the last
  // integer both sides still read the same, and cost_projection.py is pinned
  // to it for that reason.
  const parsed = JSON.parse('{"n":9007199254740993}');
  assert.equal(String(parsed.n), '9007199254740992');  // the file said ...93
  assert.equal(Number.isInteger(parsed.n), true);      // and the guard says yes

  const exact = Number.MAX_SAFE_INTEGER;
  assert.equal(JSON.parse(`{"n":${exact}}`).n, exact);
  assert.doesNotThrow(
    () => projectCostReceipt(receipt({ usage: { input_tokens: exact } })),
  );
  assert.throws(
    () => projectCostReceipt(receipt({ usage: { input_tokens: exact + 1 } })),
    /usage.input_tokens is out of range/,
  );
});

test('two retries from different stages are two lines', () => {
  // Both derive the name `retry` from the producer. Rejecting the second as a
  // duplicate would drop a call that really was billed.
  const projected = projectCostReceipt(receipt({
    estimated_cost_usd: 0.2,
    known_cost_usd: 0.2,
    model_cost_usd: 0.2,
    runtime_cost_usd: null,
    components: [
      component({
        name: 'retry', stage: 'generation', retry_kind: 'infrastructure',
        known_cost_usd: 0.1, model_calls: 1,
      }),
      component({
        name: 'retry', stage: 'self_qa', retry_kind: 'semantic',
        known_cost_usd: 0.1, model_calls: 1,
      }),
    ],
  }));
  assert.deepEqual(projected.components.map((line) => line.stage), ['generation', 'self_qa']);
});

test('the same stage and retry kind twice is rejected', () => {
  const line = component({ known_cost_usd: 0.1, model_calls: 1 });
  assert.throws(
    () => projectCostReceipt(receipt({
      estimated_cost_usd: 0.2,
      known_cost_usd: 0.2,
      model_cost_usd: 0.2,
      runtime_cost_usd: null,
      components: [line, { ...line }],
    })),
    /duplicate component keys/,
  );
});

test('two models read under one stage stay two lines', () => {
  // The case this reader used to reject. Grading a deliverable with a picture
  // and a recording in it calls a vision model and an audio model, both under
  // `perception`. Keyed on the stage alone the second is a duplicate; summed
  // into the first it is a row of tokens belonging to two price rates, which
  // no table can price and no reader can take apart afterwards.
  const projected = projectCostReceipt(receipt({
    estimated_cost_usd: 0.2,
    known_cost_usd: 0.2,
    model_cost_usd: 0.2,
    runtime_cost_usd: null,
    components: [
      component({
        name: 'perception', stage: 'perception',
        known_cost_usd: 0.1, model_calls: 1,
        provider: 'azure', resolved_model: 'gpt-5.4',
      }),
      component({
        name: 'perception', stage: 'perception',
        known_cost_usd: 0.1, model_calls: 1,
        provider: 'azure', resolved_model: 'gpt-audio-1.5',
      }),
    ],
  }));
  assert.deepEqual(
    projected.components.map((line) => line.resolved_model),
    ['gpt-5.4', 'gpt-audio-1.5'],
  );
});

test('an unrecorded identity field reads back as null, not as a default', () => {
  const [line] = projectCostReceipt(receipt({
    components: [component({ provider: 'azure', deployment: '  gold-judge  ' })],
  })).components;
  assert.equal(line.provider, 'azure');
  // Trimmed, because the surrounding whitespace is not part of the name.
  assert.equal(line.deployment, 'gold-judge');
  // Written before identity was recorded. Reads back unattributed rather than
  // credited to whatever else was on the receipt.
  assert.equal(line.requested_model, null);
  assert.equal(line.resolved_model, null);
  assert.equal(line.api_version, null);
});

test('an identity long enough to be prose is rejected', () => {
  assert.throws(
    () => projectCostReceipt(receipt({
      components: [component({ deployment: 'x'.repeat(129) })],
    })),
    /too long to be an identifier/,
  );
  assert.throws(
    () => projectCostReceipt(receipt({
      components: [component({ provider: 7 })],
    })),
    /must be a string/,
  );
});

// ── Run summaries ─────────────────────────────────────────────────────────

test('a run with no receipts summarizes to null', () => {
  assert.equal(summarizeCostReceipts([row(null), row(null)]), null);
  assert.equal(summarizeCostReceipts([]), null);
});

test('a complete run reports a total and a per-deliverable figure', () => {
  const summary = summarizeCostReceipts(
    [
      row(projectCostReceipt(receipt())),
      row(projectCostReceipt(receipt({
        estimated_cost_usd: 0.75,
        known_cost_usd: 0.75,
        model_cost_usd: 0.75,
        runtime_cost_usd: null,
        components: [],
      }))),
    ],
    { successfulDeliverables: 2 },
  );

  assert.equal(summary.status, 'complete');
  assert.equal(summary.known_cost_usd, 1.0);
  assert.equal(summary.estimated_cost_usd, 1.0);
  assert.equal(summary.avg_cost_usd, 0.5);
  assert.equal(summary.median_cost_usd, 0.5);
  assert.equal(summary.max_cost_usd, 0.75);
  assert.equal(summary.cost_per_successful_deliverable_usd, 0.5);
  assert.equal(summary.coverage_pct, 100);
  // The disclaimer lives on the summary, which is the payload a reader sees a
  // headline number in. It is not a field of the receipt itself.
  assert.equal(summary.estimate_basis, ESTIMATE_BASIS);
});

test('one partial receipt makes the run total a floor', () => {
  const summary = summarizeCostReceipts(
    [
      row(projectCostReceipt(receipt())),
      row(projectCostReceipt(receipt({
        status: 'partial',
        estimated_cost_usd: null,
        known_cost_usd: 0.1,
        model_cost_usd: 0.1,
        runtime_cost_usd: null,
        components: [],
        missing_reasons: ['runtime_cost_unpriced'],
      }))),
    ],
    { successfulDeliverables: 2 },
  );

  assert.equal(summary.status, 'partial');
  assert.equal(summary.known_cost_usd, 0.35);
  // A floor is not a total, and it is not divided into a per-unit headline.
  assert.equal(summary.estimated_cost_usd, null);
  assert.equal(summary.cost_per_successful_deliverable_usd, null);
  assert.deepEqual(summary.missing_reasons, ['runtime_cost_unpriced']);
});

test('unavailable receipts are counted but never priced', () => {
  const summary = summarizeCostReceipts([
    row(projectCostReceipt(unmeasured('unavailable'))),
  ]);

  assert.equal(summary.status, 'unavailable');
  assert.equal(summary.measured_tasks, 0);
  assert.equal(summary.unavailable_tasks, 1);
  assert.equal(summary.avg_cost_usd, null);
  assert.equal(summary.known_cost_usd, 0);
});

test('a run against a model with no published price stays partial, not not_run', () => {
  // The shape Stage 3 actually produced. `azure:gpt-5.6-sol` is absent from
  // experiments/execution_envelope/model_price_table.json, so every judge call
  // settles `price_missing` and the receipt's known floor is $0 — the contract
  // working, since the calls and their tokens are kept and only the USD is
  // refused. `measuredAmount` then nulls that floor so no reader takes it for
  // "so far it has cost nothing", which leaves the run with nothing measured.
  //
  // Nothing measured is not nothing done. Deciding the run's state from the
  // amounts sent this past `partial` to `not_run`, which renders as `Not graded`
  // beside 17 graded tasks and 1784 calls.
  const unpriced = projectCostReceipt(unmeasured('partial', {
    model_calls: 114,
    usage: { input_tokens: 3142728, output_tokens: 46245 },
    missing_reasons: ['price_missing'],
    components: [
      component({
        name: 'grading',
        stage: 'grading',
        status: 'partial',
        known_cost_usd: 0,
        model_calls: 113,
        missing_reasons: ['price_missing'],
      }),
    ],
  }));

  const summary = summarizeCostReceipts([row(unpriced), row(unpriced)]);

  assert.equal(summary.status, 'partial');
  assert.equal(summary.partial_tasks, 2);
  assert.equal(summary.not_run_tasks, 0);
  assert.equal(summary.measured_tasks, 0);
  // No figure was measured, so none is offered. The run is still not erased.
  assert.equal(summary.estimated_cost_usd, null);
  assert.deepEqual(summary.missing_reasons, ['price_missing']);
});

test('work that never ran does not stop the rest being a total', () => {
  // cost_receipts.py drops not_run receipts before deciding the summary's
  // status, so a run where one task was skipped and the rest priced cleanly is
  // complete. Agreeing with it matters more than either answer alone: the
  // dashboard reads this summariser and the report reads that one, off the
  // same file.
  const summary = summarizeCostReceipts(
    [
      row(projectCostReceipt(receipt())),
      row(projectCostReceipt(unmeasured('not_run'))),
    ],
    { successfulDeliverables: 1 },
  );

  assert.equal(summary.status, 'complete');
  assert.equal(summary.not_run_tasks, 1);
  assert.equal(summary.known_cost_usd, 0.25);
  assert.equal(summary.estimated_cost_usd, 0.25);
  assert.equal(summary.cost_per_successful_deliverable_usd, 0.25);
});

test('failed-task cost is reported beside the total, not removed from it', () => {
  const summary = summarizeCostReceipts(
    [
      row(projectCostReceipt(receipt())),
      row(
        projectCostReceipt(receipt({
          estimated_cost_usd: 0.4,
          known_cost_usd: 0.4,
          model_cost_usd: 0.4,
          runtime_cost_usd: null,
          components: [],
        })),
        { succeeded: false },
      ),
    ],
    { successfulDeliverables: 1 },
  );

  assert.equal(summary.known_cost_usd, 0.65);
  assert.equal(summary.failed_task_count, 1);
  assert.equal(summary.failed_task_cost_usd, 0.4);
  // Every failure here was priced, so the amount is the amount.
  assert.equal(summary.failed_measured_tasks, 1);
  assert.equal(summary.successful_deliverables, 1);
});

test('a failure billed against an unpriced model is not counted as measured', () => {
  // Mirrors test_a_failure_billed_against_an_unpriced_model_is_not_counted_as_measured.
  //
  // Two failures against a model the price table has no entry for contribute
  // nothing to the sum, and the sum they never joined stays 0 — the same
  // number two free failures leave behind. Only the count separates them.
  const unpriced = () =>
    row(projectCostReceipt(unmeasured('partial', { missing_reasons: ['price_missing'] })), {
      succeeded: false,
    });
  const summary = summarizeCostReceipts([unpriced(), unpriced()]);

  assert.equal(summary.failed_task_count, 2);
  assert.equal(summary.failed_measured_tasks, 0);
  assert.equal(summary.failed_task_cost_usd, 0);
});

test('a genuinely free failure stays apart from one that was never priced', () => {
  // The discrimination the count exists for, asserted as a pair. Both report
  // failed_task_cost_usd === 0; if failed_measured_tasks ever stops telling
  // them apart, a paid failure reads as a free one.
  const free = summarizeCostReceipts([
    row(
      projectCostReceipt(receipt({
        estimated_cost_usd: 0,
        known_cost_usd: 0,
        model_cost_usd: 0,
        runtime_cost_usd: 0,
        model_calls: 0,
        components: [],
      })),
      { succeeded: false },
    ),
  ]);
  const neverPriced = summarizeCostReceipts([
    row(projectCostReceipt(unmeasured('partial', { missing_reasons: ['price_missing'] })), {
      succeeded: false,
    }),
  ]);

  assert.equal(free.failed_task_cost_usd, 0);
  assert.equal(neverPriced.failed_task_cost_usd, 0);
  assert.equal(free.failed_task_count, 1);
  assert.equal(neverPriced.failed_task_count, 1);
  assert.equal(free.failed_measured_tasks, 1);
  assert.equal(neverPriced.failed_measured_tasks, 0);
});

test('a partly priced set of failures reports how much of it was priced', () => {
  const summary = summarizeCostReceipts([
    row(
      projectCostReceipt(receipt({
        estimated_cost_usd: 0.4,
        known_cost_usd: 0.4,
        model_cost_usd: 0.4,
      })),
      { succeeded: false },
    ),
    row(projectCostReceipt(unmeasured('partial', { missing_reasons: ['price_missing'] })), {
      succeeded: false,
    }),
  ]);

  assert.equal(summary.failed_task_count, 2);
  assert.equal(summary.failed_measured_tasks, 1);
  assert.equal(summary.failed_task_cost_usd, 0.4);
});

test('components aggregate across tasks', () => {
  const summary = summarizeCostReceipts([
    row(projectCostReceipt(receipt())),
    row(projectCostReceipt(receipt())),
  ]);

  assert.deepEqual(summary.components, [
    {
      name: 'generation',
      stage: 'generation',
      retry_kind: 'none',
      provider: null,
      deployment: null,
      requested_model: null,
      resolved_model: null,
      api_version: null,
      tasks: 2,
      known_cost_usd: 0.5,
      complete_tasks: 2,
      model_calls: 6,
      missing_reasons: [],
      status: 'complete',
    },
  ]);
});

test('two retries in one task are one task in the component total', () => {
  // `tasks` sits beside the amount as "how many tasks paid this". A task that
  // retried twice paid each of these once; counting the lines would make that
  // column exceed the number of tasks in the run.
  //
  // They are two rows, not one. Generation's retry and Self-QA's retry both
  // display as `Retry`, and folding them by that label summed a $0.15 charge
  // into a $0.05 one and published `retry | $0.20 | 3 calls` — a row over two
  // stages that no reader can take apart again.
  const summary = summarizeCostReceipts([
    row(projectCostReceipt(receipt({
      estimated_cost_usd: 0.2,
      known_cost_usd: 0.2,
      model_cost_usd: 0.2,
      runtime_cost_usd: null,
      components: [
        component({
          name: 'retry', stage: 'generation', retry_kind: 'infrastructure',
          known_cost_usd: 0.15, model_calls: 2, usage: {},
        }),
        component({
          name: 'retry', stage: 'self_qa', retry_kind: 'semantic',
          known_cost_usd: 0.05, model_calls: 1, usage: {},
        }),
      ],
    }))),
  ]);

  assert.deepEqual(summary.components, [
    {
      name: 'retry',
      stage: 'generation',
      retry_kind: 'infrastructure',
      provider: null,
      deployment: null,
      requested_model: null,
      resolved_model: null,
      api_version: null,
      tasks: 1,
      known_cost_usd: 0.15,
      complete_tasks: 1,
      model_calls: 2,
      missing_reasons: [],
      status: 'complete',
    },
    {
      name: 'retry',
      stage: 'self_qa',
      retry_kind: 'semantic',
      provider: null,
      deployment: null,
      requested_model: null,
      resolved_model: null,
      api_version: null,
      tasks: 1,
      known_cost_usd: 0.05,
      complete_tasks: 1,
      model_calls: 1,
      missing_reasons: [],
      status: 'complete',
    },
  ]);
  // The guard this test was written for still holds: one task, and no row
  // claiming more tasks paid it than the run contains.
  assert.ok(summary.components.every((entry) => entry.tasks === 1));
});

test('two models read under one stage are two rows in the run total', () => {
  // The same rule one line down. A deliverable holding a picture and a
  // recording is read by two models under one `perception` stage, and they are
  // priced from different entries — so a row of their summed tokens is a figure
  // neither entry produces. `retry_kind` cannot separate these: both are first
  // attempts, and the only thing that differs is who was called.
  const summary = summarizeCostReceipts([
    row(projectCostReceipt(receipt({
      estimated_cost_usd: 0.33,
      known_cost_usd: 0.33,
      model_cost_usd: 0.33,
      runtime_cost_usd: null,
      components: [
        component({
          name: 'perception', stage: 'perception', retry_kind: 'none',
          provider: 'azure', requested_model: 'sees-things',
          resolved_model: 'sees-things', known_cost_usd: 0.03,
          model_calls: 1, usage: {},
        }),
        component({
          name: 'perception', stage: 'perception', retry_kind: 'none',
          provider: 'azure', requested_model: 'hears-things',
          resolved_model: 'hears-things', known_cost_usd: 0.3,
          model_calls: 1, usage: {},
        }),
      ],
    }))),
  ]);

  assert.equal(summary.components.length, 2);
  assert.deepEqual(
    summary.components.map((entry) => entry.resolved_model),
    ['hears-things', 'sees-things'],
  );
  assert.deepEqual(
    summary.components.map((entry) => entry.known_cost_usd),
    [0.3, 0.03],
  );
  // Both carry the same label, which is why the label cannot be the key.
  assert.ok(summary.components.every((entry) => entry.name === 'perception'));
});

test('a missing reason names the row it belongs to', () => {
  // Kept only at the run level, "no rate is published for this model" told a
  // reader that something went unpriced but never which thing — and with the
  // two readers merged into one row there was nothing it could have named.
  const summary = summarizeCostReceipts([
    row(projectCostReceipt(receipt({
      status: 'partial',
      estimated_cost_usd: null,
      known_cost_usd: 0.03,
      model_cost_usd: 0.03,
      runtime_cost_usd: null,
      components: [
        component({
          name: 'perception', stage: 'perception', retry_kind: 'none',
          provider: 'azure', resolved_model: 'sees-things',
          known_cost_usd: 0.03, model_calls: 1, usage: {},
        }),
        component({
          name: 'perception', stage: 'perception', retry_kind: 'none',
          provider: 'azure', resolved_model: 'unheard-of',
          status: 'partial', known_cost_usd: null, model_calls: 1, usage: {},
          missing_reasons: ['price_missing'],
        }),
      ],
      missing_reasons: ['price_missing'],
    }))),
  ]);

  const byModel = Object.fromEntries(
    summary.components.map((entry) => [entry.resolved_model, entry]),
  );
  assert.deepEqual(byModel['sees-things'].missing_reasons, []);
  assert.equal(byModel['sees-things'].status, 'complete');
  assert.deepEqual(byModel['unheard-of'].missing_reasons, ['price_missing']);
  assert.equal(byModel['unheard-of'].status, 'partial');
  // The unpriced row still counted its call and still did not claim to be free.
  assert.equal(byModel['unheard-of'].known_cost_usd, 0);
  assert.equal(byModel['unheard-of'].model_calls, 1);
  assert.equal(summary.estimated_cost_usd, null);
});

test('coverage reports the rows that carry no receipt at all', () => {
  const summary = summarizeCostReceipts([
    row(projectCostReceipt(receipt())),
    row(null),
    row(null),
    row(null),
  ]);

  assert.equal(summary.total_tasks, 4);
  assert.equal(summary.receipt_tasks, 1);
  assert.equal(summary.coverage_pct, 25);
});

// ── A row with no receipt is a hole, not a task that cost zero ────────────
//
// `costReceiptsByTask` in scripts/aggregate-grades.mjs only records a task
// whose `grading_cost` projects non-null, then `gradingCostSummary` maps over
// *every* raw task. A graded run where some tasks carry a cost and others do
// not is therefore the ordinary shape here, not an edge case — and every such
// task that also errored was subtracted from the failure count while still
// counting in `total_tasks`.

test('a failed row with no receipt is still counted as a failure', () => {
  const summary = summarizeCostReceipts([
    row(projectCostReceipt(receipt())),
    row(null, { succeeded: false }),
  ]);

  assert.equal(summary.failed_task_count, 1);
  // Nothing is invented about what it cost: it joins neither the amount nor
  // the count of failures that could be priced.
  assert.equal(summary.failed_measured_tasks, 0);
  assert.equal(summary.failed_task_cost_usd, 0);
});

test('a successful row with no receipt is not counted as a failure', () => {
  // The negative control. A missing cost record says nothing about whether the
  // work succeeded, so the branch that rescues the failing row must not
  // conjure a failure out of the quiet one.
  const summary = summarizeCostReceipts([
    row(projectCostReceipt(receipt())),
    row(null),
  ]);

  assert.equal(summary.failed_task_count, 0);
  assert.equal(summary.total_tasks, 2);
  assert.equal(summary.receipt_tasks, 1);
});

test('a row with no receipt stops the run reading as complete', () => {
  const summary = summarizeCostReceipts(
    [row(projectCostReceipt(receipt())), row(null, { succeeded: false })],
    { successfulDeliverables: 1 },
  );

  assert.equal(summary.status, 'partial');
  // A floor is published as a floor: the recorded amount stays, the headline
  // total and the per-unit figure do not.
  assert.equal(summary.known_cost_usd, 0.25);
  assert.equal(summary.estimated_cost_usd, null);
  assert.equal(summary.cost_per_successful_deliverable_usd, null);
});

test('only a complete run is downgraded by a missing receipt', () => {
  // partial, unavailable and not_run already decline to claim the run is
  // whole, so the downgrade has nothing to add to them. Pinning each one keeps
  // a later edit from widening the branch into runs it never meant to touch.
  const cases = [
    ['partial', unmeasured('partial', { known_cost_usd: 0.1 })],
    ['unavailable', unmeasured('unavailable')],
    ['not_run', unmeasured('not_run')],
  ];
  for (const [expected, projected] of cases) {
    const summary = summarizeCostReceipts([
      row(projectCostReceipt(projected)),
      row(null, { succeeded: false }),
    ]);
    assert.equal(summary.status, expected);
  }
});

test('a run where every row carries a receipt is unchanged', () => {
  // The published-experiment guarantee: with no hole the branch is
  // unreachable, so a fully recorded run keeps its total and its per-unit
  // figure.
  const summary = summarizeCostReceipts(
    [row(projectCostReceipt(receipt())), row(projectCostReceipt(receipt()))],
    { successfulDeliverables: 2 },
  );

  assert.equal(summary.status, 'complete');
  assert.equal(summary.estimated_cost_usd, 0.5);
  assert.equal(summary.cost_per_successful_deliverable_usd, 0.25);
  assert.equal(summary.failed_task_count, 0);
});

test('a run where no row carries a receipt is still no record', () => {
  // Already asserted above for the summary as a whole; repeated here as the
  // boundary of this change, because a run of nothing but holes must keep
  // rendering as "no record" rather than as a partial run that cost nothing.
  assert.equal(
    summarizeCostReceipts([row(null), row(null, { succeeded: false })]),
    null,
  );
});

// ── Ledger reference ──────────────────────────────────────────────────────

test('the ledger reference normalises to path and digest', () => {
  assert.deepEqual(
    projectCostLedgerReference({ path: 'cost_ledger.jsonl', sha256: 'b'.repeat(64) }),
    { path: 'cost_ledger.jsonl', sha256: 'b'.repeat(64) },
  );
  assert.equal(projectCostLedgerReference(null), null);
});

test('unusable ledger pointers are rejected', () => {
  for (const value of [
    { path: '../secrets.jsonl', sha256: 'b'.repeat(64) },
    { path: '/etc/passwd', sha256: 'b'.repeat(64) },
    { path: 'cost_ledger.jsonl', sha256: 'short' },
    { sha256: 'b'.repeat(64) },
    // A component longer than NAME_MAX cannot name a file that exists.
    { path: `data/grades/${'a'.repeat(256)}.jsonl`, sha256: 'b'.repeat(64) },
    // Nor can a path this deep be one of ours; the bound is 512.
    { path: `${Array(200).fill('dir').join('/')}/l.jsonl`, sha256: 'b'.repeat(64) },
    // A leading dot or dash stays out even though `_` was let in.
    { path: 'data/grades/.hidden/l.jsonl', sha256: 'b'.repeat(64) },
    { path: 'data/grades/-oh/l.jsonl', sha256: 'b'.repeat(64) },
  ]) {
    assert.throws(() => projectCostLedgerReference(value), /cost_ledger/);
  }
});

// The field is a path from the repository root, and every real one runs through
// `_shards`, `_repeats` or `_diagnostic`. The pattern used to require each
// component to start with `[A-Za-z0-9]`, which never mattered while both
// writers emitted a bare filename and rejects essentially every real path now
// that they do not. The per-component bound moved with it: the old 128
// excluded seven run-identity filenames that exist on disk, and 255 is NAME_MAX
// rather than a preference. Kept in step with `core/cost_projection.py`, which
// carries the same two constants and the same reasoning.
test('the paths published grades actually carry are accepted', () => {
  const suffix = '.cost_ledger.jsonl';
  // 239 bytes all in: the longest single component under data/grades today.
  const longest = 'a'.repeat(239 - suffix.length) + suffix;
  for (const path of [
    'data/grades/_shards/stem/shard-004-of-011.cost_ledger.jsonl',
    'data/grades/_repeats/stem/r2.cost_ledger.jsonl',
    'data/grades/_diagnostic/' + 'a'.repeat(64) + '/g.cost_ledger.jsonl',
    `data/grades/${longest}`,
  ]) {
    assert.deepEqual(
      projectCostLedgerReference({ path, sha256: 'b'.repeat(64) }),
      { path, sha256: 'b'.repeat(64) },
      path,
    );
  }
});

// ── Reason vocabulary ─────────────────────────────────────────────────────

/**
 * `missing_reasons` is a closed enum. The grade schema enforces it on the way
 * in, the producer defines it, and the dashboard translates it — three copies
 * of one list, which is exactly the shape that drifts.
 *
 * The dashboard's copy is TypeScript, so it is read as text rather than
 * imported. That is uglier than an import and worth it: a ninth reason added
 * to the schema fails here, at `node --test`, instead of reaching the screen
 * as an untranslated slug among English labels.
 */
test('every reason the schema allows has a display label', async () => {
  const { readFile } = await import('node:fs/promises');
  const root = new URL('../../', import.meta.url);

  const schema = JSON.parse(
    await readFile(new URL('batch-runner/schemas/grade.schema.json', root), 'utf8'),
  );
  const allowed = schema.$defs.costMissingReason.enum;
  assert.ok(allowed.length >= 8, 'the schema should still constrain the reasons');

  const source = await readFile(new URL('src/lib/cost.ts', root), 'utf8');
  const block = source.match(
    /const MISSING_REASON_LABELS: Record<string, string> = \{([^}]*)\}/,
  );
  assert.ok(block, 'src/lib/cost.ts should still declare MISSING_REASON_LABELS');
  const labelled = [...block[1].matchAll(/^\s{2}(\w+):/gm)].map((m) => m[1]);

  assert.deepEqual([...labelled].sort(), [...allowed].sort());
});

// ── A summary this build did not compute ──────────────────────────────────
//
// `summarizeCostReceipts` above is sound because it did the arithmetic. The
// other producer of the same shape is `build_cost_summaries` in
// batch-runner/core/cost_projection.py, and what it writes travels inside
// `report_data.json` — fetched unauthenticated from HuggingFace for all 26
// experiments, since no results directory carries a local copy. Until this
// projector existed the aggregator spread that object into the published index
// verbatim and the dashboard rendered it as money.

function summaryFixture(overrides = {}) {
  return {
    schema_version: COST_RECEIPT_SCHEMA_VERSION,
    currency: 'USD',
    estimate_basis: ESTIMATE_BASIS,
    status: 'complete',
    total_tasks: 4,
    receipt_tasks: 4,
    measured_tasks: 4,
    coverage_pct: 100,
    complete_tasks: 4,
    partial_tasks: 0,
    unavailable_tasks: 0,
    not_run_tasks: 0,
    known_cost_usd: 1.2,
    estimated_cost_usd: 1.2,
    avg_cost_usd: 0.3,
    median_cost_usd: 0.3,
    p95_cost_usd: 0.3,
    max_cost_usd: 0.3,
    successful_deliverables: 4,
    cost_per_successful_deliverable_usd: 0.3,
    failed_task_count: 0,
    failed_task_cost_usd: 0,
    components: [],
    price_table_sha256: null,
    missing_reasons: [],
    ...overrides,
  };
}

const refuses = (overrides, pattern) => assert.throws(
  () => projectCostSummary(summaryFixture(overrides)),
  pattern,
);

test('a well-formed summary passes through with its figures intact', () => {
  const projected = projectCostSummary(summaryFixture());
  assert.equal(projected.status, 'complete');
  assert.equal(projected.estimated_cost_usd, 1.2);
  assert.equal(projected.known_cost_usd, 1.2);
  assert.equal(projected.receipt_tasks, 4);
  assert.equal(projected.estimate_basis, ESTIMATE_BASIS);
});

test('no summary at all stays no summary', () => {
  assert.equal(projectCostSummary(null), null);
  assert.equal(projectCostSummary(undefined), null);
  assert.equal(projectCostSummaries(null), null);
  assert.equal(projectCostSummaries({ problem_solving_cost: null }), null);
});

// ── the biconditional, in both directions ─────────────────────────────────
//
// `estimated_cost_usd = known_total if complete_run else None` in the Python,
// `completeRun ? knownTotal : null` in the mirror above, and `complete_run` is
// exactly `status === 'complete'`. Each direction is a different lie, so each
// is refused separately.

test('a run that is not complete may not name a total', () => {
  // What the dashboard does with this is the reason: `summaryTotalCell` gates
  // on `estimated_cost_usd !== null`, never on the status printed beside it,
  // so $0.5000 renders as settled under a card corner reading `Partly recorded`.
  refuses(
    { status: 'partial', complete_tasks: 3, partial_tasks: 1 },
    /is partial but carries a total/,
  );
  refuses(
    { status: 'unavailable', complete_tasks: 0, unavailable_tasks: 4, known_cost_usd: 0 },
    /is unavailable but carries a total/,
  );
});

test('a complete run must name the total it is complete about', () => {
  // `undefined !== null` is true, so an absent field passes the dashboard's
  // gate and `formatCostUsd(undefined)` reaches `undefined.toFixed`. The
  // experiment page goes down with a TypeError; nothing renders at all.
  const missing = summaryFixture();
  delete missing.estimated_cost_usd;
  assert.throws(() => projectCostSummary(missing), /is complete without a total/);
  refuses({ estimated_cost_usd: null }, /is complete without a total/);
});

test('a complete run may not estimate something other than what it knows', () => {
  refuses({ estimated_cost_usd: 9.9 }, /its total is not what it knows/);
});

test('a summary with no known total at all is refused', () => {
  const missing = summaryFixture();
  delete missing.known_cost_usd;
  assert.throws(() => projectCostSummary(missing), /known_cost_usd is required/);
});

// ── the counts have to be the same counts ─────────────────────────────────

test('the status buckets must add up to the receipts they sort', () => {
  // Each receipt lands in exactly one bucket, so the buckets are the receipts
  // counted a second way. Disagreement is the only evidence that something
  // rewrote one side without the other.
  refuses({ complete_tasks: 3 }, /buckets that do not add up/);
  refuses({ not_run_tasks: 1 }, /buckets that do not add up/);
});

test('a bucket that is absent is not read as a zero', () => {
  const missing = summaryFixture();
  delete missing.partial_tasks;
  assert.throws(() => projectCostSummary(missing), /partial_tasks is required/);
});

test('a run cannot hold more receipts than it has tasks', () => {
  refuses({ total_tasks: 2 }, /more receipts than it has tasks/);
});

test('a run cannot price more tasks than it holds receipts for', () => {
  refuses({ measured_tasks: 5, total_tasks: 6 }, /prices more tasks than it holds/);
});

test('coverage has to be a percentage', () => {
  refuses({ coverage_pct: 101 }, /coverage_pct must be a percentage/);
  refuses({ coverage_pct: -1 }, /coverage_pct must be a percentage/);
  refuses({ coverage_pct: null }, /coverage_pct must be a percentage/);
  refuses({ coverage_pct: '100' }, /coverage_pct must be a percentage/);
});

test('failures cannot outnumber the tasks that could have failed', () => {
  refuses({ failed_task_count: 5 }, /more failures than it has tasks/);
});

test('priced failures cannot outnumber the failures', () => {
  refuses(
    { failed_task_count: 1, failed_measured_tasks: 2 },
    /prices more failures than it counted/,
  );
});

// `failed_measured_tasks` is optional in src/types/cost.ts because reports
// published before the count existed do not carry it — including all three of
// the real ones. Absent must stay absent: a zero invented here would tell
// `failedTaskCostCell` that the failures were priced and cost nothing.
test('a summary from before the priced-failure count existed keeps its silence', () => {
  const older = summaryFixture();
  delete older.failed_measured_tasks;
  const projected = projectCostSummary(older);
  assert.equal('failed_measured_tasks' in projected, false);

  const newer = projectCostSummary(summaryFixture({ failed_task_count: 2, failed_measured_tasks: 1 }));
  assert.equal(newer.failed_measured_tasks, 1);
});

// ── the header both sides agree on ────────────────────────────────────────

test('a summary from another schema or another currency is refused', () => {
  refuses({ schema_version: 'cost-receipt-v2' }, /schema_version cost-receipt-v1/);
  refuses({ currency: 'KRW' }, /denominated in USD/);
  refuses({ status: 'done' }, /status must be one of/);
  assert.throws(() => projectCostSummary('1.20'), /must be an object/);
  assert.throws(() => projectCostSummary([summaryFixture()]), /must be an object/);
});

test('a component list is held to the same rules a receipt holds it to', () => {
  const line = {
    name: 'grading', stage: 'grading', retry_kind: 'none', status: 'complete',
    known_cost_usd: 0.6, model_calls: 1, usage: {}, missing_reasons: [],
  };
  assert.equal(projectCostSummary(summaryFixture({ components: [line] })).components.length, 1);
  refuses({ components: [line, { ...line }] }, /duplicate component keys/);
  refuses({ components: {} }, /components must be a list/);
});

test('an unknown cost field is named rather than dropped', () => {
  // The two ways a cost stops being shown — never recorded, and recorded under
  // a name the dashboard does not read — look identical on screen.
  assert.throws(
    () => projectCostSummaries({ grading_cost: summaryFixture(), perception_cost: summaryFixture() }),
    /unknown cost field: perception_cost/,
  );
});

test('a wrapper keeps each field under its own name', () => {
  const both = projectCostSummaries({
    problem_solving_cost: summaryFixture(),
    grading_cost: summaryFixture({ known_cost_usd: 0.4, estimated_cost_usd: 0.4 }),
  });
  assert.equal(both.problem_solving_cost.known_cost_usd, 1.2);
  assert.equal(both.grading_cost.known_cost_usd, 0.4);
});

// ── acceptance: the rules must not be stricter than the producers ─────────

/**
 * Everything `summarizeCostReceipts` builds has to survive the projector.
 *
 * These are two independent implementations of one contract — one computes a
 * summary, the other decides whether to believe one — and the interesting
 * failure is not a bad payload getting through but a good one being refused. A
 * rule that is one degree too strict fails the Pages build on real data, and it
 * fails it for every experiment at once.
 */
test('every summary the summariser produces is one the projector accepts', () => {
  const line = (status, cost) => ({
    receipt: {
      status,
      known_cost_usd: cost,
      model_calls: 1,
      usage: { input_tokens: 100 },
      missing_reasons: status === 'complete' ? [] : ['usage_absent'],
      components: [{
        name: 'generation', stage: 'generation', retry_kind: 'none',
        status: status === 'complete' ? 'complete' : 'partial',
        known_cost_usd: cost, model_calls: 1, usage: {}, missing_reasons: [],
      }],
    },
    succeeded: true,
  });

  const corpus = {
    'a complete run': [line('complete', 0.5), line('complete', 0.25)],
    'one unknown row': [line('complete', 0.5), line('partial', 0.25)],
    'nothing recorded': [line('unavailable', 0), line('unavailable', 0)],
    'nothing asked for': [line('not_run', 0), line('not_run', 0)],
    'a mixture': [line('complete', 0.5), line('partial', 0.25), line('unavailable', 0), line('not_run', 0)],
    'a row with no receipt': [line('complete', 0.5), { receipt: null, succeeded: true }],
    'a failure that cost money': [line('complete', 0.5), { ...line('complete', 0.25), succeeded: false }],
  };

  for (const [name, rows] of Object.entries(corpus)) {
    const summary = summarizeCostReceipts(rows);
    assert.ok(summary, `${name} should produce a summary`);
    const projected = projectCostSummary(JSON.parse(JSON.stringify(summary)), name);
    assert.equal(projected.status, summary.status, name);
    assert.equal(projected.estimated_cost_usd, summary.estimated_cost_usd, name);
    assert.equal(projected.known_cost_usd, summary.known_cost_usd, name);
    assert.equal(projected.receipt_tasks, summary.receipt_tasks, name);
  }
});

/**
 * And so does every summary sitting in the published index right now.
 *
 * Three of the twenty-six reports carry one. They came off HuggingFace, not out
 * of this repository, which is the entire reason the projector exists — so they
 * are the one corpus worth reading from disk rather than constructing.
 */
test('every cost summary in the published index is accepted', async () => {
  const { readFile } = await import('node:fs/promises');
  const index = JSON.parse(
    await readFile(new URL('../../public/generated/reports-index.json', import.meta.url), 'utf8'),
  );
  let seen = 0;
  for (const report of index.reports ?? []) {
    if (!report.cost_summary && !report.cost_ledger) continue;
    seen += 1;
    const summaries = projectCostSummaries(report.cost_summary, report.short_id ?? 'report');
    projectCostLedgerReference(report.cost_ledger, report.short_id ?? 'report');
    for (const summary of Object.values(summaries ?? {})) {
      assert.equal(
        summary.estimated_cost_usd !== null,
        summary.status === 'complete',
        'the published index should already obey the biconditional',
      );
    }
  }
  assert.ok(seen >= 3, `expected at least the 3 known cost-carrying reports, saw ${seen}`);
});

// ── Audio, and the difference between a measured zero and a silence ───────

// Shard 8 of the exp035 grading round, which is the evidence this section was
// written from. Its ledger measured 2,400 input audio tokens over the eight
// calls it sent to the speech reader, and the receipt published beside it says
// nothing about them, because `cost-receipt-v1` had no field to say it in.
// The same amounts appear in batch-runner/tests/test_cost_projection.py.
const SHARD_8_USAGE = {
  input_tokens: 7_107_879,
  cached_input_tokens: 4_391_813,
  output_tokens: 603_481,
  reasoning_tokens: 496_609,
  audio_input_tokens: 2_400,
  audio_output_tokens: 0,
};

test('an audio count reaches the reader at both levels', () => {
  const projected = projectCostReceipt(receipt({
    model_calls: 1722,
    usage: SHARD_8_USAGE,
    components: [component({
      name: 'perception',
      stage: 'perception',
      model_calls: 8,
      usage: { input_tokens: 4843, audio_input_tokens: 2400, audio_output_tokens: 0 },
    })],
  }));

  assert.equal(projected.usage.audio_input_tokens, 2400);
  assert.equal(projected.components[0].usage.audio_input_tokens, 2400);
  // Unchanged, and deliberately so: audio is a share of the input the provider
  // already reported, not something to add to it.
  assert.equal(projected.usage.input_tokens, 7_107_879);
});

test('a kind nobody measured stays null rather than becoming zero', () => {
  const projected = projectCostReceipt(receipt({
    usage: { input_tokens: 1200, audio_input_tokens: null, audio_output_tokens: null },
    components: [component({
      usage: { input_tokens: 1200, audio_input_tokens: null, audio_output_tokens: null },
    })],
  }));

  for (const usage of [projected.usage, projected.components[0].usage]) {
    // Present and null. Dropping the key would be the same loss by a quieter
    // route: a reader cannot tell an absent key from one that was never in
    // this contract.
    assert.ok('audio_input_tokens' in usage);
    assert.equal(usage.audio_input_tokens, null);
    assert.equal(usage.audio_output_tokens, null);
  }
});

test('a measured zero and a silence do not arrive looking alike', () => {
  const projected = projectCostReceipt(receipt({
    usage: { audio_input_tokens: 0, audio_output_tokens: null },
  }));

  assert.equal(projected.usage.audio_input_tokens, 0);
  assert.equal(projected.usage.audio_output_tokens, null);
});

test('an invalid audio count is refused like every other kind', () => {
  // The fields are new; the rules they answer to are not. Nothing about audio
  // gets a lenient path into a published report.
  for (const [value, message] of [
    [-1, /audio_input_tokens is out of range/],
    [1.5, /audio_input_tokens must be an integer/],
    [true, /audio_input_tokens must be an integer/],
    ['2400', /audio_input_tokens must be an integer/],
  ]) {
    assert.throws(
      () => projectCostReceipt(receipt({ usage: { audio_input_tokens: value } })),
      message,
    );
  }
});

/**
 * The boundary this repair stops at, written down rather than left to be found.
 *
 * `summarizeCostReceipts` rolls amounts, coverage and component lines across a
 * run, and carries no `usage` at any level — not audio, and not the four kinds
 * that predate it. That is the shape it has always had, so audio is not being
 * dropped here relative to anything else. Adding token counts to the run
 * summary would change what every published report's `summary.cost` block
 * contains, which is a separate decision from repairing the receipt contract.
 */
test('the run summary carries no token counts of any kind', () => {
  const summary = summarizeCostReceipts([
    row(projectCostReceipt(receipt({ model_calls: 1722, usage: SHARD_8_USAGE }))),
  ]);

  assert.ok(!('usage' in summary));
  for (const total of summary.components) assert.ok(!('usage' in total));
});
