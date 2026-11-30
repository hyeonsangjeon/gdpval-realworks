'use strict';

// Live summary observer for the GHCP AHP task path. It NEVER throws into the
// host: every hook is wrapped, the original call always runs with unchanged
// arguments, and a failure inside the observer is recorded and then ignored.
// It records summaries only (no prompt, body, header or tool text):
//   - per /responses or /chat/completions request: model, effort, body sha256/bytes
//   - per response event (created/completed/incomplete/failed): status, model,
//     effort, usage numbers, output item types. The event is the SSE `event:`
//     name, or for a data-only frame the payload's `type`.
//     Frames are split on the accumulated stream, so a CRLF, LF or CR line end
//     cut across two chunks still ends its line (a trailing CR waits for the
//     next chunk).
//   - native IPC: thread/start and thread/resume (request and result),
//     turn/start (with the approval, permissions and approvals reviewer each
//     one carries),
//     thread/tokenUsage/updated including cacheWriteInputTokens, which
//     chat/usage drops (codexMapAppServerEvents.ts:514-535 vs :574).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const SCHEMA = 'ghcp-ahp-live-observer-v1';
const LINE_LIMIT = 256 * 1024;
const TOTAL_LIMIT = 32 * 1024 * 1024;
const PENDING_LIMIT = 64 * 1024 * 1024;
const AGENT_ENTRY = 'vs/platform/agentHost/node/agentHostMain';
const ENV_KEYS = ['GHCP_AHP_LIVE_DIR', 'GHCP_AHP_LIVE_OBSERVER_SHA256'];
const CONFIG_KEYS = new Set(['model', 'model_provider', 'model_reasoning_effort', 'model_context_window',
  'model_catalog_json', 'features.multi_agent']);
const RESPONSE_EVENTS = new Set(['response.created', 'response.completed', 'response.incomplete', 'response.failed']);
const DATA_ONLY_RESPONSE = /"type"\s*:\s*"response\.(?:created|completed|incomplete|failed)"/;

function scalar(value) {
  if (value === null || ['boolean', 'number'].includes(typeof value)) return value;
  if (typeof value === 'string') return value.length > 256 ? '[VALUE_TOO_LONG]' : value;
  return value === undefined ? 'not_reported' : '[NON_SCALAR]';
}

function numbers(value, depth = 0) {
  // Usage objects carry token counts only; keep numbers and nested counts.
  if (typeof value === 'number') return value;
  if (!value || typeof value !== 'object' || Array.isArray(value) || depth > 2) return undefined;
  const result = {};
  for (const [key, item] of Object.entries(value)) {
    const kept = numbers(item, depth + 1);
    if (kept !== undefined) result[key] = kept;
  }
  return result;
}

function lines(onLine, delimiter, overflow) {
  let pending = '';
  return {
    feed(text) {
      pending += text;
      let index;
      while ((index = pending.indexOf(delimiter)) >= 0) {
        const line = pending.slice(0, index);
        pending = pending.slice(index + delimiter.length);
        onLine(line);
      }
      if (pending.length > PENDING_LIMIT) { pending = ''; overflow(); }
    },
  };
}

// Server-sent events (WHATWG HTML 9.2.6): a line ends at CRLF, LF or CR and an
// empty line ends the event. Lines are cut from the accumulated text, never per
// chunk, and a CR at the very end waits for the next chunk (it may be half of
// a CRLF). onEvent gets the event's lines; end() dispatches a final unended one.
function sseEvents(onEvent, overflow) {
  const EOL = /\r\n|\r|\n/g;
  let pending = '', event = [], size = 0;
  function line(text) {
    if (text === '') {
      if (event.length) onEvent(event);
      event = []; size = 0;
      return;
    }
    event.push(text);
    size += text.length;
  }
  function drain(final) {
    EOL.lastIndex = 0;
    let start = 0, match;
    while ((match = EOL.exec(pending))) {
      if (!final && match[0] === '\r' && EOL.lastIndex === pending.length) break;
      line(pending.slice(start, match.index));
      start = EOL.lastIndex;
    }
    pending = pending.slice(start);
    if (size + pending.length > PENDING_LIMIT) { pending = ''; event = []; size = 0; overflow(); }
  }
  return {
    feed(text) { pending += text; drain(false); },
    end() {
      drain(true);
      if (pending !== '') line(pending);
      pending = '';
      line('');
    },
  };
}

function instrument(original, options) {
  const { emit } = options;
  let sequence = 0, bytes = 0, dropped = 0, ipcNumber = 0, httpNumber = 0, full = false;
  function record(kind, fields = {}) {
    try {
      if (full) { dropped++; return; }
      let line = JSON.stringify({ schema: SCHEMA, sequence: ++sequence, kind, pid: process.pid, ...fields }) + '\n';
      if (Buffer.byteLength(line) > LINE_LIMIT) {
        line = JSON.stringify({ schema: SCHEMA, sequence, kind: 'observer_line_dropped', original_kind: kind, pid: process.pid }) + '\n';
      }
      bytes += Buffer.byteLength(line);
      if (bytes > TOTAL_LIMIT) {
        full = true; dropped++;
        emit(JSON.stringify({ schema: SCHEMA, sequence: ++sequence, kind: 'observer_full', pid: process.pid }) + '\n');
        return;
      }
      emit(line);
    } catch { /* never throw into the host */ }
  }
  function guard(where, action) {
    try { return action(); } catch (error) { record('observer_error', { where, name: scalar(error && error.name) }); return undefined; }
  }

  function summarizeRequest(stream, route, address, init) {
    const body = typeof init?.body === 'string' ? init.body : null;
    const fields = { stream, route, method: scalar(init?.method || 'GET'), host: address.host, path: address.pathname,
      body_bytes: body === null ? 'not_reported' : Buffer.byteLength(body),
      body_sha256: body === null ? 'not_reported' : crypto.createHash('sha256').update(body).digest('hex'),
      model: 'not_reported', effort: 'not_reported', stream_requested: 'not_reported' };
    if (body !== null) {
      guard('request_json', () => {
        const value = JSON.parse(body);
        fields.model = scalar(value.model);
        fields.effort = scalar(value.reasoning?.effort ?? value.reasoning_effort);
        fields.stream_requested = scalar(value.stream);
        fields.service_tier = scalar(value.service_tier);
      });
    }
    record('capi_request', fields);
  }

  function summarizeResponse(stream, event, value) {
    const response = event === 'http_json' ? value : value?.response;
    if (!response || typeof response !== 'object') return;
    record('capi_response', { stream, event, type: scalar(value?.type),
      status: scalar(response.status), model: scalar(response.model), id: scalar(response.id),
      effort: scalar(response.reasoning?.effort), service_tier: scalar(response.service_tier),
      usage: numbers(response.usage) ?? 'not_reported',
      output_types: Array.isArray(response.output) ? response.output.map(item => scalar(item?.type)) : 'not_reported',
      error_code: scalar(response.error?.code) });
  }

  function observeBody(stream, response) {
    const sse = (response.headers.get('content-type') || '').startsWith('text/event-stream');
    // A non-2xx body (a 429 page, say) is not a response object: count it only.
    const success = typeof response.status === 'number' && response.status >= 200 && response.status < 300;
    let total = 0, finished = false, plain = [];
    const decoder = new TextDecoder();
    const parser = sseEvents(parts => guard('sse_frame', () => {
      let event = parts.find(line => line.startsWith('event:'))?.slice(6).trim();
      // A named event that is not a response event is skipped unparsed.
      if (event !== undefined && !RESPONSE_EVENTS.has(event)) return;
      const data = parts.filter(line => line.startsWith('data:')).map(line => line.slice(5).replace(/^ /, '')).join('\n');
      if (!data || data === '[DONE]') return;
      if (event === undefined) {
        // Data-only SSE: the event name is the payload's type (as ghcp_ahp_first_turn.py
        // accepts). Deltas are skipped without parsing.
        if (!DATA_ONLY_RESPONSE.test(data)) return;
        const value = JSON.parse(data);
        event = typeof value?.type === 'string' ? value.type : undefined;
        if (RESPONSE_EVENTS.has(event)) summarizeResponse(stream, event, value);
        return;
      }
      summarizeResponse(stream, event, JSON.parse(data));
    }), () => record('capi_stream_overflow', { stream }));
    function chunk(part) {
      guard('chunk', () => {
        total += part.byteLength;
        const text = decoder.decode(part, { stream: true });
        if (sse) parser.feed(text);
        else if (success && total <= PENDING_LIMIT) plain.push(text);
      });
    }
    function end() {
      if (finished) return;
      finished = true;
      guard('end', () => {
        const rest = decoder.decode();
        if (sse) { parser.feed(rest); parser.end(); }
        else if (success && total <= PENDING_LIMIT) guard('json_body', () => summarizeResponse(stream, 'http_json', JSON.parse(plain.join('') + rest)));
        record('capi_end', { stream, bytes: total });
        plain = [];
      });
    }
    guard('reader', () => {
      if (!response.body || typeof response.body.getReader !== 'function') return;
      const getReader = response.body.getReader.bind(response.body);
      response.body.getReader = function (...args) {
        const reader = getReader(...args);
        guard('reader_wrap', () => {
          const read = reader.read.bind(reader);
          reader.read = async function (...readArgs) {
            const value = await read(...readArgs);
            if (value && value.value) chunk(value.value);
            if (value && value.done) end();
            return value;
          };
        });
        return reader;
      };
    });
    guard('text', () => {
      if (typeof response.text !== 'function') return;
      const text = response.text.bind(response);
      response.text = async function () {
        const value = await text();
        chunk(Buffer.from(value)); end();
        return value;
      };
    });
  }

  async function wrappedFetch(url, init) {
    let stream;
    guard('fetch_request', () => {
      const address = new URL(typeof url === 'string' || url instanceof URL ? url : url.url);
      const route = /\/(?:v1\/)?responses\/?$/.test(address.pathname) ? 'responses'
        : /\/chat\/completions\/?$/.test(address.pathname) ? 'chat_completions' : null;
      if (!route) return;
      stream = `http-${++httpNumber}`;
      summarizeRequest(stream, route, address, init);
    });
    let response;
    try {
      response = await original.fetch(url, init);
    } catch (error) {
      if (stream) record('capi_error', { stream, name: scalar(error && error.name) });
      throw error; // The host's own error, unchanged.
    }
    if (stream) {
      guard('fetch_response', () => {
        record('capi_headers', { stream, status: scalar(response.status) });
        observeBody(stream, response);
      });
    }
    return response;
  }

  function observeNative(child, stream) {
    const pending = new Map();
    function request(line) {
      if (!/"method":"(?:thread\/start|thread\/resume|turn\/start)"/.test(line)) return;
      const value = JSON.parse(line);
      const p = value.params || {};
      if (value.method === 'thread/resume') {
        // ThreadResumeParams from codexAgent.ts:7447-7530 (the reload before the first paid send).
        pending.set(String(value.id), 'thread/resume');
        record('ipc_thread_resume', { stream, id: scalar(value.id), thread_id: scalar(p.threadId),
          model: scalar(p.model), model_provider: scalar(p.modelProvider), approval: scalar(p.approvalPolicy),
          approvals_reviewer: scalar(p.approvalsReviewer), sandbox: scalar(p.sandbox),
          permissions: scalar(p.permissions), context_window: scalar(p.config?.model_context_window) });
      } else if (value.method === 'thread/start') {
        pending.set(String(value.id), 'thread/start');
        record('ipc_thread_start', { stream, id: scalar(value.id), model: scalar(p.model),
          model_provider: scalar(p.modelProvider), approval: scalar(p.approvalPolicy), sandbox: scalar(p.sandbox),
          permissions: scalar(p.permissions), context_window: scalar(p.config?.model_context_window),
          reasoning_effort: scalar(p.config?.model_reasoning_effort), web_search: scalar(p.config?.web_search),
          approvals_reviewer: scalar(p.approvalsReviewer) });
      } else {
        // TurnStartParams from codexAgent.ts:2028-2058 and :6628-6638. sandboxPolicy is never sent there;
        // recorded because it replaces the thread's profile when permissions is absent.
        record('ipc_turn_start', { stream, id: scalar(value.id), thread_id: scalar(p.threadId),
          model: scalar(p.model), effort: scalar(p.effort), approval: scalar(p.approvalPolicy),
          permissions: scalar(p.permissions), sandbox_policy: scalar(p.sandboxPolicy),
          approvals_reviewer: scalar(p.approvalsReviewer),
          collaboration_mode: scalar(p.collaborationMode?.mode),
          collaboration_effort: scalar(p.collaborationMode?.settings?.reasoning_effort),
          service_tier: scalar(p.serviceTier) });
      }
    }
    function response(line) {
      if (line.includes('"thread/tokenUsage/updated"')) {
        const value = JSON.parse(line);
        if (value.method !== 'thread/tokenUsage/updated') return;
        const p = value.params || {}, usage = p.tokenUsage || {};
        record('ipc_token_usage', { stream, thread_id: scalar(p.threadId), turn_id: scalar(p.turnId),
          last: numbers(usage.last) ?? 'not_reported', total: numbers(usage.total) ?? 'not_reported',
          model_context_window: scalar(usage.modelContextWindow) });
        return;
      }
      if (!pending.size || !line.includes('"result"') || !line.includes('"thread"')) return;
      const value = JSON.parse(line);
      const key = String(value.id);
      if (!pending.has(key)) return;
      const method = pending.get(key);
      pending.delete(key);
      const r = value.result || {}, sandbox = r.sandbox || r.sandboxPolicy || {};
      record('ipc_thread_start_result', { stream, method, id: scalar(value.id), thread_id: scalar(r.thread?.id),
        model: scalar(r.model), model_provider: scalar(r.modelProvider),
        reasoning_effort: scalar(r.reasoningEffort ?? r.effort), approval: scalar(r.approvalPolicy),
        sandbox: { type: scalar(sandbox.type), network: scalar(sandbox.networkAccess),
          writable_roots: Array.isArray(sandbox.writableRoots) ? sandbox.writableRoots.length : 'not_reported',
          exclude_slash_tmp: scalar(sandbox.excludeSlashTmp), exclude_tmpdir_env_var: scalar(sandbox.excludeTmpdirEnvVar) },
        permission_profile: scalar(r.activePermissionProfile?.id), error: Object.hasOwn(value, 'error') });
    }
    const out = lines(line => guard('ipc_request', () => request(line)), '\n', () => record('ipc_overflow', { stream, side: 'stdin' }));
    const back = lines(line => guard('ipc_response', () => response(line)), '\n', () => record('ipc_overflow', { stream, side: 'stdout' }));
    guard('stdin_wrap', () => {
      const write = child.stdin.write;
      child.stdin.write = function (chunk, ...rest) {
        guard('stdin_chunk', () => out.feed(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8')));
        return write.call(this, chunk, ...rest);
      };
    });
    guard('stdout_wrap', () => {
      const emitOriginal = child.stdout.emit;
      child.stdout.emit = function (event, ...rest) {
        // Observe the existing consumer; never add a listener that forces flow.
        if (event === 'data') guard('stdout_chunk', () => back.feed(typeof rest[0] === 'string' ? rest[0] : Buffer.from(rest[0]).toString('utf8')));
        return emitOriginal.call(this, event, ...rest);
      };
    });
  }

  function wrappedSpawn(command, args, settings) {
    let native = false, env;
    guard('spawn_check', () => {
      native = Array.isArray(args) && args[0] === 'app-server';
      if (!native) return;
      env = { ...(settings?.env || process.env) };
      // Tool children of the native agent must not load this observer.
      for (const key of Object.keys(env)) if (key.startsWith('GHCP_AHP_LIVE_') || key === 'NODE_OPTIONS') delete env[key];
    });
    if (!native || !env) return original.spawn(command, args, settings);
    const child = original.spawn(command, args, { ...settings, env });
    guard('native_record', () => {
      const stream = `ipc-${++ipcNumber}`;
      const overrides = args.flatMap((arg, index) => arg === '-c' && typeof args[index + 1] === 'string' ? [args[index + 1]] : []);
      record('native_started', { stream, command: path.basename(String(command)),
        config_overrides: overrides.filter(value => CONFIG_KEYS.has(value.split('=')[0].trim())),
        override_keys: overrides.map(value => value.split('=')[0].trim()) });
      observeNative(child, stream);
    });
    return child;
  }

  function wrappedFork(modulePath, args, settings) {
    let forkSettings = settings;
    guard('fork', () => {
      if (settings?.env?.VSCODE_ESM_ENTRYPOINT !== AGENT_ENTRY || !options.observerPath) return;
      // VS Code strips NODE_OPTIONS from forks; add this observer explicitly.
      const env = { ...settings.env };
      for (const key of ENV_KEYS) if (process.env[key] !== undefined) env[key] = process.env[key];
      forkSettings = { ...settings, env, execArgv: [...(settings.execArgv || []), '--require', options.observerPath] };
      record('agent_fork_instrumented', { entrypoint: AGENT_ENTRY });
    });
    return original.fork(modulePath, args, forkSettings);
  }
  record('observer_installed', { entrypoint: scalar(options.entrypoint || 'fixture'),
    observer_sha256: scalar(options.observerSha256 || 'fixture'), sha256_verified: options.sha256Verified === true,
    hooks: ['fetch_summary', 'native_ipc_summary', 'agent_fork'] });
  return { fetch: wrappedFetch, spawn: wrappedSpawn, fork: wrappedFork, record };
}

function activate() {
  try {
    const directory = process.env.GHCP_AHP_LIVE_DIR;
    if (!directory || !path.isAbsolute(directory)) return;
    const observerSha256 = crypto.createHash('sha256').update(fs.readFileSync(__filename)).digest('hex');
    const output = fs.openSync(path.join(directory, `live-${process.pid}.jsonl`), 'wx', 0o600);
    const childProcess = require('node:child_process');
    const { syncBuiltinESMExports } = require('node:module');
    const wrapped = instrument({ spawn: childProcess.spawn, fetch: globalThis.fetch, fork: childProcess.fork }, {
      emit: line => fs.writeSync(output, line), observerPath: __filename, observerSha256,
      sha256Verified: observerSha256 === process.env.GHCP_AHP_LIVE_OBSERVER_SHA256,
      entrypoint: process.env.VSCODE_ESM_ENTRYPOINT || path.basename(process.argv[1] || ''),
    });
    childProcess.spawn = wrapped.spawn;
    childProcess.fork = wrapped.fork;
    syncBuiltinESMExports();
    if (typeof globalThis.fetch === 'function') globalThis.fetch = wrapped.fetch;
  } catch { /* An observer that cannot start leaves the host untouched. */ }
}

module.exports = { instrument, SCHEMA };
activate();
