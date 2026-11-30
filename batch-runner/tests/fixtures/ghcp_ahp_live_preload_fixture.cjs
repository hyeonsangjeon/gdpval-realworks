'use strict';

// Drives ghcp_ahp_live_preload.cjs with fake fetch/spawn/fork. No network,
// host or native binary. Prints {records, results} as one JSON line.
const path = require('node:path');
const { EventEmitter } = require('node:events');

delete process.env.GHCP_AHP_LIVE_DIR; // activate() must stay a no-op here.
const { instrument } = require(path.join(__dirname, '..', '..', 'ghcp_ahp_live_preload.cjs'));

const records = [];
const results = {};
function make(original) {
  return instrument(original, { emit: line => records.push(JSON.parse(line)), observerPath: '/observer.cjs',
    observerSha256: 'f'.repeat(64), sha256Verified: true, entrypoint: 'vs/platform/agentHost/node/agentHostMain' });
}

function sse(events) {
  return events.map(([event, data]) => `event: ${event}\ndata: ${typeof data === 'string' ? data : JSON.stringify(data)}\n\n`).join('');
}

function dataOnly(values) {
  return values.map(value => `data: ${typeof value === 'string' ? value : JSON.stringify(value)}\n\n`).join('');
}

function streamResponse(text, chunkSize = 7, status = 200, type = 'text/event-stream') {
  const bytes = Buffer.from(text);
  let offset = 0;
  const body = new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) { controller.close(); return; }
      controller.enqueue(new Uint8Array(bytes.subarray(offset, offset + chunkSize)));
      offset += chunkSize;
    },
  });
  return new Response(body, { status, headers: { 'content-type': type } });
}

async function consume(response) {
  const reader = response.body.getReader();
  const parts = [];
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    parts.push(Buffer.from(value));
  }
  return Buffer.concat(parts).toString('utf8');
}

async function main() {
  const mode = process.argv[2];
  if (mode === 'sse') {
    const completed = { type: 'response.completed', response: { id: 'r1', status: 'completed', model: 'gpt-5.6-sol-2026-03-05',
      reasoning: { effort: 'max' }, service_tier: 'default',
      usage: { input_tokens: 1200, input_tokens_details: { cached_tokens: 1000 }, output_tokens: 30,
        output_tokens_details: { reasoning_tokens: 20 }, total_tokens: 1230 },
      output: [{ type: 'reasoning', summary: ['PRIVATE'] }, { type: 'function_call', arguments: 'PRIVATE' }] } };
    const text = sse([['response.created', { type: 'response.created', response: { status: 'in_progress', model: 'gpt-5.6-sol' } }],
      ['response.output_text.delta', { delta: 'PRIVATE' }], ['response.completed', completed]]);
    const body = JSON.stringify({ model: 'gpt-5.6-sol', reasoning: { effort: 'max' }, stream: true, input: [{ text: 'PRIVATE' }] });
    const wrapped = make({ fetch: async () => streamResponse(text) });
    const response = await wrapped.fetch('https://api.enterprise.githubcopilot.com/responses', { method: 'POST', body });
    results.consumed_equal = (await consume(response)) === text;
    results.body = body;
  } else if (mode === 'dataonly') {
    // No `event:` lines at all: the event name is the payload type.
    const text = dataOnly([{ type: 'response.created', response: { status: 'in_progress', model: 'gpt-5.6-sol' } },
      { type: 'response.output_text.delta', delta: 'PRIVATE' }, 'not json and not a response type',
      { type: 'response.completed', response: { id: 'r2', status: 'completed', model: 'gpt-5.6-sol-2026-03-05',
        reasoning: { effort: 'max' }, usage: { input_tokens: 5, output_tokens: 1 }, output: [{ type: 'message' }] } },
      '[DONE]']);
    const body = JSON.stringify({ model: 'gpt-5.6-sol', reasoning: { effort: 'max' }, stream: true });
    const wrapped = make({ fetch: async () => streamResponse(text, 5) });
    const response = await wrapped.fetch('https://api.enterprise.githubcopilot.com/responses', { method: 'POST', body });
    results.consumed_equal = (await consume(response)) === text;
  } else if (mode === 'http429') {
    const body = JSON.stringify({ model: 'gpt-5.6-sol', reasoning: { effort: 'max' }, stream: true });
    const wrapped = make({ fetch: async () => streamResponse('Too many requests, PRIVATE', 4, 429, 'text/plain') });
    const response = await wrapped.fetch('https://api.enterprise.githubcopilot.com/responses', { method: 'POST', body });
    results.consumed_equal = (await consume(response)) === 'Too many requests, PRIVATE';
  } else if (mode === 'broken') {
    const text = sse([['response.completed', '{not json'], ['response.failed', { type: 'response.failed', response: { status: 'failed', model: 'gpt-5.6-sol' } }]]);
    const wrapped = make({ fetch: async () => streamResponse(text, 3) });
    const response = await wrapped.fetch(new URL('https://api.githubcopilot.com/v1/responses'), { method: 'POST', body: 'not json' });
    results.consumed_equal = (await consume(response)) === text;
    const other = await wrapped.fetch('https://api.github.com/copilot_internal/user', { method: 'GET' }).catch(() => null);
    results.other_status = other && other.status;
    const failing = make({ fetch: async () => { const error = new TypeError('fetch failed'); error.marker = 7; throw error; } });
    try { await failing.fetch('https://api.githubcopilot.com/responses', { method: 'POST', body: '{}' }); }
    catch (error) { results.error_marker = error.marker; }
  } else if (mode === 'native') {
    let received;
    const child = new EventEmitter();
    child.stdin = { written: [], write(chunk) { this.written.push(String(chunk)); return true; } };
    child.stdout = new EventEmitter();
    const wrapped = make({ spawn: (command, args, settings) => { received = settings; return child; } });
    const env = { PATH: '/usr/bin', NODE_OPTIONS: '--require=x', GHCP_AHP_LIVE_DIR: '/x', KEEP: '1' };
    const returned = wrapped.spawn('/sdk/codex', ['app-server', '-c', 'model="gpt-5.6-sol"', '-c',
      'model_catalog_json="/held.json"', '-c', 'model_providers.vscode-proxy.base_url="http://127.0.0.1:9/v1"'], { env });
    results.same_child = returned === child;
    results.child_env = received.env;
    const start = JSON.stringify({ id: 4, method: 'thread/start', params: { model: 'gpt-5.6-sol', modelProvider: 'vscode-proxy',
      approvalPolicy: 'on-request', approvalsReviewer: 'user',
      config: { model_context_window: 1000000, model_reasoning_effort: 'max', web_search: 'disabled' } } });
    child.stdin.write(start.slice(0, 20));
    child.stdin.write(start.slice(20) + '\n' + JSON.stringify({ id: 5, method: 'turn/start', params: { threadId: 't1', model: 'gpt-5.6-sol',
      effort: 'max', approvalPolicy: 'on-request', permissions: 'vscode-workspace', approvalsReviewer: 'user', collaborationMode: { mode: 'default', settings: { reasoning_effort: 'max' } },
      input: [{ text: 'PRIVATE' }] } }) + '\n');
    const result = JSON.stringify({ id: 4, result: { thread: { id: 't1' }, model: 'gpt-5.6-sol', modelProvider: 'vscode-proxy',
      reasoningEffort: 'max', approvalPolicy: 'on-request', sandbox: { type: 'workspaceWrite', networkAccess: false,
        writableRoots: ['/a'], excludeSlashTmp: true, excludeTmpdirEnvVar: false }, activePermissionProfile: { id: 'vscode-workspace' } } });
    const usage = JSON.stringify({ method: 'thread/tokenUsage/updated', params: { threadId: 't1', turnId: 'u1', tokenUsage: {
      last: { inputTokens: 10, cachedInputTokens: 4, cacheWriteInputTokens: 6, outputTokens: 2, reasoningOutputTokens: 1, totalTokens: 12 },
      total: { inputTokens: 10, cachedInputTokens: 4, cacheWriteInputTokens: 6, outputTokens: 2, reasoningOutputTokens: 1, totalTokens: 12 },
      modelContextWindow: 1000000 } } });
    child.stdout.emit('data', Buffer.from(result + '\n' + usage.slice(0, 30)));
    child.stdout.emit('data', Buffer.from(usage.slice(30) + '\n{bad json}\n'));
    results.written = child.stdin.written.join('');
    let passthrough;
    make({ spawn: (command, args, settings) => { passthrough = settings; return {}; } }).spawn('/bin/sh', ['-c', 'true'], env);
    results.passthrough_same = passthrough === env;
  } else if (mode === 'crlf') {
    // One response stream with CRLF, CR-only and data-only CRLF line ends, cut at every byte offset
    // and also delivered one byte per chunk; each delivery gets a fresh observer.
    const completed = { type: 'response.completed', response: { id: 'r3', status: 'completed', model: 'gpt-5.6-sol-2026-03-05',
      reasoning: { effort: 'max' }, usage: { input_tokens: 9, output_tokens: 2 }, output: [{ type: 'message' }] } };
    const created = { type: 'response.created', response: { status: 'in_progress', model: 'gpt-5.6-sol' } };
    const named = sse([['response.created', created], ['response.output_text.delta', { delta: 'PRIVATE' }],
      ['response.output_text.delta', { delta: 'PRIVATE' }], ['response.completed', completed]]);
    const unnamed = dataOnly([created, { type: 'response.output_text.delta', delta: 'PRIVATE' }, completed, '[DONE]']);
    const variants = { crlf: named.replace(/\n/g, '\r\n'), cr: named.replace(/\n/g, '\r'),
      dataonly_crlf: unnamed.replace(/\n/g, '\r\n') };
    const body = JSON.stringify({ model: 'gpt-5.6-sol', reasoning: { effort: 'max' }, stream: true });
    results.cases = [];
    for (const [name, text] of Object.entries(variants)) {
      const bytes = Buffer.from(text);
      const cuts = [];
      for (let offset = 1; offset < bytes.length; offset++) cuts.push([bytes.subarray(0, offset), bytes.subarray(offset)]);
      cuts.push(Array.from(bytes, byte => Buffer.from([byte])));
      for (const [index, parts] of cuts.entries()) {
        const local = [];
        const wrapped = instrument({ fetch: async () => new Response(new ReadableStream({
          start(controller) { for (const part of parts) controller.enqueue(new Uint8Array(part)); controller.close(); },
        }), { status: 200, headers: { 'content-type': 'text/event-stream' } }) }, { emit: line => local.push(JSON.parse(line)),
          observerPath: '/observer.cjs', observerSha256: 'f'.repeat(64), sha256Verified: true, entrypoint: 'fixture' });
        const response = await wrapped.fetch('https://api.enterprise.githubcopilot.com/responses', { method: 'POST', body });
        const consumed = await consume(response);
        results.cases.push({ name, cut: index + 1 < cuts.length ? index + 1 : 'every_byte', equal: consumed === text,
          events: local.filter(row => row.kind === 'capi_response').map(row => row.event),
          completed_model: local.filter(row => row.event === 'response.completed').map(row => row.model),
          faults: local.filter(row => !['observer_installed', 'capi_request', 'capi_headers', 'capi_response', 'capi_end'].includes(row.kind)).map(row => row.kind),
          private: JSON.stringify(local).includes('PRIVATE') });
      }
    }
  } else if (mode === 'resume') {
    // The pinned host's reload before the first paid send: prewarm thread/start, then
    // thread/unsubscribe and thread/resume, then turn/start (codexAgent.ts:7104-7114, :7447-7530).
    const child = new EventEmitter();
    child.stdin = { written: [], write(chunk) { this.written.push(String(chunk)); return true; } };
    child.stdout = new EventEmitter();
    const wrapped = make({ spawn: () => child });
    wrapped.spawn('/sdk/codex', ['app-server'], { env: { PATH: '/usr/bin' } });
    const policy = { approvalPolicy: 'on-request', approvalsReviewer: 'user' };
    const result = (id, profile) => JSON.stringify({ id, result: { thread: { id: 't1' }, model: 'gpt-5.6-sol',
      modelProvider: 'vscode-proxy', reasoningEffort: 'max', approvalPolicy: 'on-request', approvalsReviewer: 'user',
      sandbox: { type: 'workspaceWrite', networkAccess: false, writableRoots: ['/a'] }, activePermissionProfile: { id: profile } } });
    child.stdin.write(JSON.stringify({ id: 1, method: 'thread/start', params: { model: 'gpt-6-astra', modelProvider: 'vscode-proxy',
      ...policy, config: { web_search: 'disabled' } } }) + '\n');
    child.stdout.emit('data', Buffer.from(result(1, 'vscode-workspace') + '\n'));
    child.stdin.write(JSON.stringify({ id: 2, method: 'thread/unsubscribe', params: { threadId: 't1' } }) + '\n');
    child.stdout.emit('data', Buffer.from(JSON.stringify({ id: 2, result: { status: 'unsubscribed' } }) + '\n'));
    child.stdin.write(JSON.stringify({ id: 3, method: 'thread/resume', params: { threadId: 't1', model: 'gpt-5.6-sol',
      modelProvider: 'vscode-proxy', ...policy, permissions: process.argv[3] || 'vscode-workspace',
      config: { model_context_window: 1000000 }, developerInstructions: 'PRIVATE' } }) + '\n');
    child.stdout.emit('data', Buffer.from(result(3, process.argv[4] || 'vscode-workspace') + '\n'));
    // argv[5]: 'absent' omits permissions (codexAgent.ts:6633); 'sandbox' also sets a sandboxPolicy.
    const turn = { absent: {}, sandbox: { sandboxPolicy: { type: 'dangerFullAccess' } } }[process.argv[5]]
      ?? { permissions: 'vscode-workspace' };
    child.stdin.write(JSON.stringify({ id: 4, method: 'turn/start', params: { threadId: 't1', model: 'gpt-5.6-sol', effort: 'max',
      ...policy, ...turn, input: [{ text: 'PRIVATE' }] } }) + '\n');
  } else if (mode === 'fork') {
    let received;
    const wrapped = make({ fork: (modulePath, args, settings) => { received = settings; return {}; } });
    process.env.GHCP_AHP_LIVE_DIR = '/live';
    wrapped.fork('bootstrap-fork', ['--type=agentHost'], { env: { VSCODE_ESM_ENTRYPOINT: 'vs/platform/agentHost/node/agentHostMain' }, execArgv: ['--max-old-space-size=1'] });
    results.agent = received;
    const other = { env: { VSCODE_ESM_ENTRYPOINT: 'vs/other' } };
    wrapped.fork('bootstrap-fork', [], other);
    results.other_same = received === other;
  }
  process.stdout.write(JSON.stringify({ records, results }) + '\n');
}

main().catch(error => { process.stdout.write(JSON.stringify({ fatal: String(error && error.stack) }) + '\n'); process.exit(3); });
