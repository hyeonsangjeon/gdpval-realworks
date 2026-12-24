// Where the numbers of this note come from: two experiments in two public repositories.
//
// The small test   20 questions, 6 setups, 3 times each, May 24, 2026: one file for each run, with the tokens of every call, and one for each mark.
// The computer tasks   what their technical report prints in tables and sentences, and a list of single runs with tokens, September 16 and 17, 2026.
//
// A run is one job from start to end, a call is one request to the model within it.
const SMALL = 'when-reasoning-pays-off'
const LARGE = 'prompt-compression-billing-bench'
const TEST = 'benchmarks/03-tool-using-agent'
const PRICES = 'pricing/azure-openai-payg-2026-05.yaml'
const FIRST = 'docs/experiment/01-preliminary-comparison'
const REPORT = `${FIRST}/preliminary-comparison-20260916.md`
const ACCOUNTS = ['data/experiment/outcome-cost-evidence.json', 'data/experiment/outcome-cost-accounting.json', 'data/experiment/preliminary-comparison-summary.json']
const TWENTY = 'docs/experiment/baseline.md'
const POLICY = 'docs/experiment/execution-safety-policy.md'
const DECISIONS = 'docs/experiment/decisions.md'
const LEDGER = 'ledgers/screening.template.toml'
const TOOLS = 'docs/experiment/compressors.md'
const BRIEFING = 'docs/experiment/results-briefing-ko.md'
const TOLD = `${TEST}/prompts/system.md`

export const reads = {
  [SMALL]: [`${TEST}/runs`, `${TEST}/judge_runs`, `${TEST}/dataset.json`, `${TEST}/search_kb.json`, `${TEST}/analysis.json`, `${TEST}/analysis.md`, TOLD, PRICES],
  [LARGE]: [REPORT, ...ACCOUNTS, TWENTY, POLICY, DECISIONS, LEDGER, TOOLS, BRIEFING],
}
export const byHand = {}

const must = (condition, message) => { if (!condition) throw new Error(message) }
const SETUPS = ['gpt-4o', 'none', 'low', 'medium', 'high', 'xhigh']
const WAYS = ['none', 'squeez', 'Headroom', 'LLMLingua-2']
const whole = (digits) => Number(digits.replace(/,/g, ''))
/** The first thing a pattern finds. A sentence that was rewritten stops the recipe instead of changing a number. */
const found = (text, pattern) => { const match = text.match(pattern); must(match, `nothing in the records for ${pattern}`); return match.slice(1) }
/** The cells of a line of a table. */
const cells = (line) => line.split('|').slice(1, -1).map((cell) => cell.trim())
const between = (text, from, to) => { const start = text.indexOf(from); const end = text.indexOf(to, start + from.length); must(start >= 0 && end > start, `${from} … ${to}`); return text.slice(start + from.length, end) }

/** Read and written, hidden thinking included in what was written. */
const tokensOf = (usage) => { must(usage.input_tokens_details.cached_tokens === 0, 'a call of the small test had the discount'); return { read: usage.input_tokens, written: usage.output_tokens, hidden: usage.output_tokens_details.reasoning_tokens } }

/** The calls of one run. A record holds the tokens of the whole run and of each call that asked for a tool, so the last call is what is left. */
function callsOf({ usage, tool_calls: uses }) {
  const calls = [...new Set(uses.map((use) => use.iteration))].sort((a, b) => a - b).map((turn) => tokensOf(uses.find((use) => use.iteration === turn).usage))
  const all = tokensOf(usage)
  const last = Object.fromEntries(Object.keys(all).map((key) => [key, all[key] - calls.reduce((sum, call) => sum + call[key], 0)]))
  return last.read ? [...calls, last] : calls
}

function smallTest(records) {
  const from = (folder) => records.list(`${TEST}/${folder}`).filter((path) => path.endsWith('.json')).map((path) => [path.split('/').at(-1), records.json(path)])
  const judged = from('judge_runs').map(([, mark]) => mark)
  const marks = new Map(judged.map((mark) => [mark.source_run_filename, mark.score]))
  const reasons = new Map(judged.map((mark) => [mark.source_run_filename, mark.rationale]))
  // Six more files are a trial of the program from before the test.
  const runs = from('runs').filter(([, run]) => run.experiment_id.startsWith('exp003_'))
  const place = (run) => [Number(run.sample_id.slice(3)), run.effort ?? run.model, run.repeat + 1]
  const byPlace = (a, b) => a[0] - b[0] || SETUPS.indexOf(a[1]) - SETUPS.indexOf(b[1]) || a[2] - b[2]
  const rows = runs.map(([name, run]) => {
    const calls = callsOf(run)
    const sum = (of) => calls.reduce((total, call, index) => total + of(call, calls[index - 1]), 0)
    // Every call sends all that came before once more. What is longer than the call before it is new.
    const again = sum((call, before) => (before ? Math.min(call.read, before.read) : 0))
    const first = calls[0]?.read ?? 0
    return [...place(run), calls.length, run.tool_calls.length, first, again, run.usage.input_tokens - first - again, run.usage.output_tokens - tokensOf(run.usage).hidden, tokensOf(run.usage).hidden, marks.get(name)]
  }).sort(byPlace)
  must(rows.length === 360 && rows.every((row) => Number.isInteger(row.at(-1))), 'other than 360 marked runs')

  const said = ({ tool_name: tool, tool_result_summary: result }) => (result === 'no results' ? 'nothing' : result.startsWith('error') ? 'refused' : tool === 'calculator' ? 'calculated' : 'found')
  const headcount = runs.filter(([, run]) => run.sample_id === 'tu_18')
  const example = (question, attempt) => { const [, run] = runs.find(([, one]) => one.sample_id === question && one.effort === 'none' && one.repeat === attempt - 1); return [...place(run), callsOf(run).map(({ read, written }) => [read, written])] }
  const { cell_stats: published } = records.json(`${TEST}/analysis.json`)
  const dataset = records.json(`${TEST}/dataset.json`)
  const [asked] = dataset.filter(({ id }) => id === 'tu_18')
  // One run had the right number and lost a point over its use of the tools.
  for (const [name, run] of headcount) if (marks.get(name) === 1) found(reasons.get(name), /^Final answer was correct, but the model made an unnecessary and incorrect tool call/)
  return {
    questions: dataset.map(({ id, input, expected_tool_calls: tools }) => [Number(id.slice(3)), tools?.length ?? 0, input.split(/\s+/).length]),
    short_runs: rows,
    examples: [example('tu_05', 1), example('tu_07', 1), example('tu_17', 1), example('tu_18', 3)],
    question_18: headcount.map(([name, run]) => [...place(run), run.tool_calls.map(said), marks.get(name), Number(run.response_text === asked.verifiable_answer)]).sort(byPlace),
    searched: {
      first: [...new Set(headcount.flatMap(([, run]) => run.tool_calls.slice(0, 1).map((use) => use.tool_args.query)))],
      title: Object.keys(records.json(`${TEST}/search_kb.json`)).filter((title) => title.startsWith('employees')),
      titles: Object.keys(records.json(`${TEST}/search_kb.json`)).length,
    },
    // What the instructions say about a search without a result, what the question asks for at its end, and what the calculator can do besides sums.
    told: {
      after_nothing: found(records.text(TOLD), /If a tool returns "no results" or an error, (retry once with a clearer query)/)[0],
      at_the_end: found(asked.expected_output_shape, /employee count, (rounded down to whole employees)/)[0],
      calculator: [...new Set(headcount.flatMap(([, run]) => run.tool_calls).filter((use) => said(use) === 'refused').map((use) => found(use.tool_result_summary, /unknown function 'floor'; allowed: \[([^\]]+)\]/)[0]))].join().replace(/[' ]/g, '').split(','),
    },
    longest_call: Math.max(...runs.flatMap(([, run]) => callsOf(run).map((call) => call.read))),
    // The greeting that got half the points, and how the repository's own report explains it.
    greeting: { answers: [...new Set(runs.filter(([name, run]) => run.sample_id === 'tu_01' && marks.get(name) < 2).map(([, run]) => run.response_text))], blamed_on_a_tool: Number(found(records.text(`${TEST}/analysis.md`), /The judge counted (\d+) gpt-4o no-tool failures as "model invoked a\s+tool/)[0]) },
    marking: { model: [...new Set(judged.map((mark) => mark.judge_model))].join(), read: judged.reduce((sum, mark) => sum + mark.raw_response.usage.input_tokens, 0), written: judged.reduce((sum, mark) => sum + mark.raw_response.usage.output_tokens, 0) },
    small_published: published.filter((setup) => setup.n_used > 0).map((setup) => [setup.effort ?? setup.model, setup.n_used, setup.mean_input_tokens, setup.mean_output_tokens, setup.mean_reasoning_tokens, setup.mean_usd_per_request, setup.mean_judge_score]),
  }
}

/** The 104 graded runs: verdict and tokens from the large table, calls and the pieces handed to a shortening program from the table of each task, tokens of the shortened pieces from the third. */
function gradedRuns(report) {
  const runs = []
  for (const line of between(report, '## 품질, 실제 변경, API 사용량과 비용', '### 보존 원문으로').split('\n')) {
    const [task, way, verdict, pieces, tokens, , , time] = cells(line)
    if (!WAYS.includes(way)) continue
    const [read, discounted, written] = tokens.split(' / ').map(whole)
    const [, minutes = 0, seconds] = time.match(/^(?:(\d+)분 )?(\d+)초$/)
    must(['통과', '오답'].includes(verdict), verdict)
    runs.push({ task: task ? task.slice(1, -1) : runs.at(-1).task, way, passed: verdict === '통과' ? 1 : 0, pieces: whole(pieces.slice(0, -1)), read, discounted, written, seconds: Number(minutes) * 60 + Number(seconds), before: 0, after: 0 })
  }
  const of = (task, way) => { const run = runs.find((one) => one.task === task && one.way === way); must(run, `${task}, ${way}`); return run }
  for (const line of between(report, '### 보존 원문으로 계산한 변환 전후 토큰 수', '## 비교 조건과 해석 한계').split('\n').filter((one) => one.startsWith('| `'))) {
    const [task, way, pieces, , tokens] = cells(line)
    const run = of(task.slice(1, -1), way)
    must(run.pieces === whole(pieces.slice(0, -1)), `${task}, ${way}: ${pieces}`)
    ;[run.before, run.after] = tokens.split(' → ').map(whole)
  }
  for (const part of report.split('\n## ')) {
    const name = part.match(/^(?:별도 집단: )?`([a-z0-9.-]+)`\n/)?.[1]
    if (!name) continue
    const table = part.split('\n').filter((line) => /\| (?:pass|wrong_answer) \|/.test(line)).map(cells)
    must(table.length === 4, `${name}: ${table.length} runs`)
    for (const row of table) {
      const [way, verdict, calls, , , , , , tokens] = row
      const run = of(name, way)
      run.calls = whole(calls.split(' / ')[0])
      // The first task has the pieces that were handed over and those that changed in one cell, the others in two.
      const [handed, changed] = (row.length === 6 ? row[4].split(' / ') : row.slice(5, 7)).map(whole)
      must(changed === run.pieces && (way === 'none' || handed >= changed), `${name}, ${way}: ${handed} pieces handed over, ${changed} changed`)
      run.handed = handed
      must(run.passed === Number(verdict === 'pass') && (!tokens || tokens === [run.read, run.discounted, run.written].map((one) => one.toLocaleString('en')).join(' / ')), `${name}, ${way}: two tables differ`)
    }
  }
  return runs
}

/** Why a run ended before its grade. */
const WHY = { gaveUp: 'stopped-waiting', off: 'switched-off', service: 'service-error' }

/** The nine runs that an accident ended, from the sentences of the report. A run whose calls are not named has null. */
function cutOff(report) {
  const dollars = (pattern) => Number(found(report, pattern)[0])
  // The waiting time that ran out was the program's own, and it was taken out afterwards.
  found(report, /(Harbor의 모델 클라이언트에 HTTP 시간 제한 없음을 명시한다)/)
  const lost = between(report, '| 과제 | 첫 응답 전달 실패 시각(UTC) |', '| 합계 |').split('\n').filter((line) => line.startsWith('| `')).map(cells)
  const [first, second] = found(report, /처음 실행한 `none`과 squeez는 .*?`BrokenPipeError`로 .*?각각 확인된 API 계산 비용 `\$([\d.]+)`, `\$([\d.]+)`/)
  const [answers, chess] = found(report, /첫 `Headroom` 시도는 가상 머신 중단 전까지 HTTP 응답 (\d+)개를 받았지만 .*?확인된 API 계산 비용 `\$([\d.]+)`과 응답이 없던 마지막 요청/)
  const [film] = found(report, /`video-processing`의 첫 `LLMLingua-2` 실행 .*?HTTP 200 응답 뒤 (\d+)번째 요청에서 HTTP 500/)
  const [scene] = found(report, /`build-pov-ray`의 첫 `squeez` 실행 .*?는 (\d+)회 HTTP 200 응답을 .*? 뒤 가상 머신 중단으로 끝났다/)
  return [
    ...lost.map(([task, , , cost]) => [task.slice(1, -1), 'none', null, Number(cost.slice(1)), WHY.gaveUp]),
    ['schemelike-metacircular-eval', 'none', null, Number(first), WHY.gaveUp],
    ['schemelike-metacircular-eval', 'squeez', null, Number(second), WHY.gaveUp],
    ['schemelike-metacircular-eval', 'none', null, dollars(/뒤이어 시작한 `none`도 가상 머신 중단으로 채점 전에 끝나 확인 비용 `\$([\d.]+)`/), WHY.off],
    // 335 answers, and one more call that never got one.
    ['chess-best-move', 'Headroom', Number(answers) + 1, Number(chess), WHY.off],
    ['build-pov-ray', 'squeez', Number(scene), dollars(/`build-pov-ray`의 첫 `squeez` 실행 .*?확인된 API 계산 비용 `\$([\d.]+)`/), WHY.off],
    ['video-processing', 'LLMLingua-2', Number(film), dollars(/`video-processing`의 첫 `LLMLingua-2` 실행 .*?확인된 API 계산 비용 `\$([\d.]+)`/), WHY.service],
  ]
}

function computerTasks(records) {
  const report = records.text(REPORT)
  const graded = gradedRuns(report)
  const tasks = [...new Set(graded.map((run) => run.task))]
  must(graded.length === 104 && tasks.length === 26, `${graded.length} graded runs of ${tasks.length} tasks`)

  // Ten runs of four tasks that are in no table, because one of their four ways never came to an end.
  const [evidence, accounting, summary] = ACCOUNTS.map(records.json)
  const lasted = new Map([...report.matchAll(/^\| `([a-z0-9-]+)` \/ (none|Headroom) \| `[0-9a-f]{64}` \| (\d+)시간 (\d+)분 ([\d.]+)초/gm)].map(([, task, way, hours, minutes, seconds]) => [`${task} ${way}`, Math.round(Number(hours) * 60 + Number(minutes) + Number(seconds) / 60)]))
  const others = evidence.attempts.map(({ trial_key: key, provider_usage: usage, cost, quality_result: verdict }) => {
    const [task, way] = key.replace('-long-tail', '').split('/')
    must([null, 'pass', 'wrong_answer'].includes(verdict), verdict)
    return [task, way, usage.known_attempts + cost.api_unknown_attempts, usage.input_tokens, usage.cached_input_tokens, usage.output_tokens, verdict === null ? 'no-grade' : verdict === 'pass' ? 'passed' : 'not-passed', verdict === null ? lasted.get(`${task} ${way}`) : null]
  }).filter(([task]) => !tasks.includes(task)).sort((a, b) => a[2] - b[2])
  must(others.length === 10 && lasted.size === 5, `${others.length} other runs, ${lasted.size} long ones`)

  // Runs that were cut off and whose cost nobody published. Those of the second stop that did have a cost are the ones `cut_off` calls switched off.
  const cut = cutOff(report)
  found(report, /`llm-inference-batching-scheduler`의 첫 `squeez` 실행 `[\w-]+`와 첫 `LLMLingua-2` 실행 `[\w-]+`는 가상 머신 중단으로 완결되지 않았다/)
  // Before the four ways, 20 of the tasks had a run of their own that showed whether there was output to shorten. What these runs cost is not published.
  const first = new Set([...report.matchAll(/^- 후보 확인용 무압축 실행: `(screening-diagnostic-[\w-]+)`$/gm)].map(([, name]) => name)).size
  found(report, /별도 `none` 전체 실행은 `pass`였고 재채점·Blob 검증까지 완료됐으며, (두 번째) provider 요청에서 허용 로그 후보/)
  const chosen = first + 1
  must(chosen === Number(found(report, /새 무압축 실행에서 후보 확인 \|[^|]*\| (\d+)개 \|/)[0]) / WAYS.length, `${chosen} runs to choose the tasks`)
  // What was never given to a shortening program.
  found(records.text(BRIEFING), /(코드, 구조화된 자료, 지시와 분류가 불확실한 구간은 보호했습니다)/)
  const secondStop = Number(found(report, /중단 당시 실행 중이던 (\d+)개 시도는 품질 결과로 만들지 않고/)[0])

  // The run that waited for one answer: from that call to the moment it was stopped.
  const [waiting, waitingWay, lastCall, ...since] = found(report, /^\| `([a-z0-9-]+)` \/ (none|Headroom) \| [^\n]*?(\d+)번째 HTTP 시도 시작 `(\d\d):(\d\d):([\d.]+)`/m)
  const [hour, minute, second] = since.map(Number)
  const [day, stopHour, stopMinute] = found(report, /`(2026-09-\d\d) (\d\d):(\d\d) KST`에 운영자가 당시 실행 중이던 아래 다섯 시도를 종료했다/)
  const policy = records.text(POLICY)
  const decided = records.text(DECISIONS)
  const [firstRuns, firstGraded, firstTimeouts, firstErrors] = found(decided, /`attempt` (\d+)개를 완료했다\. (\d+)개는 품질 결과로.*?5개가 `wrong_answer`였다\. 나머지 6개는 .*?(\d+)개가 `timeout`, (\d+)개가 `provider_error`였다/).map(Number)
  const [moreRuns, moreGraded, moreErrors, moreTimeouts, moreIncomplete] = found(decided, /아직 실행하지 않은 과제 (\d+)개를 병렬도 8로 실행했다\. 새 8개 중 (\d+)개는 모두 `wrong_answer`인 유효한 품질 결과였다\. (\d+)개는 `provider_error`, (\d+)개는 `timeout`으로 .*?나머지 `make-doom-for-mips` (\d+)개는 첫 채점 전에 끝나/).map(Number)
  const twenty = records.text(TWENTY)
  const tools = records.text(TOOLS)
  const [, sampleBefore, sampleAfter] = between(tools, '## LLMLingua-2 표본', '107출현 모두').split(/# (?:before|after)\n/)
  const lastLine = (sample) => sample.trim().replace(/\n?```$/, '').trim().split('\n').at(-1)
  return {
    tasks,
    thinking: found(report, /`gpt-5\.4-2026-03-05`다\. `temperature=0`, `reasoning_effort=(\w+)`을 사용했다/)[0],
    graded: graded.map((run) => [tasks.indexOf(run.task), WAYS.indexOf(run.way), run.calls, run.read, run.discounted, run.written, run.passed, run.seconds, run.pieces, run.before, run.after, run.handed]),
    others,
    cut_off: cut,
    chosen_without_cost: chosen,
    cut_off_without_cost: { first_stop: 2, second_stop: secondStop - cut.filter((run) => run[4] === WHY.off).length },
    waited: { task: waiting, way: waitingWay, call: Number(lastCall), from: `${day}T${[hour, minute].map((one) => String(one).padStart(2, '0')).join(':')}Z`, minutes: Math.round((Number(stopHour) - 9) * 60 + Number(stopMinute) - hour * 60 - minute - second / 60) },
    large_published: {
      by_way: WAYS.map((way) => [way, summary.quality.by_condition[way].pass, summary.requests.by_condition[way].provider_http_attempts, ...['input_tokens', 'cached_input_tokens', 'output_tokens'].map((kind) => summary.provider_usage.by_condition[way][kind]), summary.calculated_cost.by_condition[way], summary.changes.by_condition[way].changed_conditions]),
      pieces: [summary.changes.changed_span_tokens_before, summary.changes.changed_span_tokens_after],
      graded_usd: Number(accounting.completed_cohort.api_calculated_cost_usd),
      unfinished_usd: Number(evidence.controls.long_tail.api_calculated_cost_known_usd),
    },
    // Of the tasks the public collection has, and what two of the tools do: how many lines one keeps, and a line before and after another one.
    collection: Number(found(report, /전체 (\d+)개 과제의 대표 표본이 아니다/)[0]),
    shortening: { squeez_lines: Number(found(tools, /앞 (\d+)개 내용 줄 뒤를 버림/)[0]), before: lastLine(sampleBefore), after: lastLine(sampleAfter) },
    repeated: {
      day: found(twenty, /^(2026-09-\d\d) UTC에 `none` 조건을 20회 실행했다/m)[0],
      passed: [...twenty.matchAll(/^\| `([a-z0-9-]+)` \| (\d+) \| 20 \|/gm)].map(([, task, passed]) => [task, Number(passed)]),
      rounds: found(twenty, /```text\n([\d, ]+)\n```/)[0].split(', ').map(Number),
      wrong_checks: Number(found(twenty, /nginx의 `wrong_answer` (\d+)건은 동등한 문법을 원본 verifier가 거부한 거짓 실패/)[0]),
      unchecked: Number(found(twenty, /원인이 독립 검증되지 않은 자동 분류 (\d+)건으로 구분한다/)[0]),
    },
    with_limits: { runs: firstRuns + moreRuns, graded: firstGraded + moreGraded, by_the_clock: firstTimeouts + moreTimeouts, service_errors: firstErrors + moreErrors, incomplete: moreIncomplete },
    limits_off: { korean_time: found(decided, /(2026-09-\d\d \d\d:\d\d) KST 이후 진행한 선별과 평가에는/)[0], calls: Number(found(decided, /과제당 provider 호출 (\d+)회, `max_turns=60`/)[0]) },
    rule: {
      calls: Number(found(policy, /attempt당 provider HTTP 시도 \| (\d+)회/)[0]), minutes: whole(found(policy, /attempt 경과 시간 \| ([\d,]+)초/)[0]) / 60, wait_minutes: Number(found(policy, /provider HTTP 대기 \| (\d+)초/)[0]) / 60,
      last_calls: Number(found(policy, /최근 논리 요청 (\d+)개에서 서로 다른 진행 신호/)[0]), different: Number(found(policy, /서로 다른 진행 신호 (\d+)개 미만/)[0]),
    },
  }
}

export function take({ [SMALL]: small, [LARGE]: large }) {
  const { models, accessed_date: day } = small.yaml(PRICES)
  const ledger = large.text(LEDGER)
  const price = (name) => Number(found(ledger, new RegExp(`^${name} = ([\\d.]+)$`, 'm'))[0])
  const { graded, ...computer } = computerTasks(large)
  return {
    prices: {
      small_day: day, ...Object.fromEntries(['gpt-4o', 'gpt-5.2'].map((model) => [model, [models[model].input_per_1m_usd, models[model].output_per_1m_usd]])),
      large_day: found(ledger, /^checked_at_utc = "(\d{4}-\d\d-\d\d)/m)[0], 'gpt-5.4': [price('input_per_million_usd'), price('cached_input_per_million_usd'), price('output_per_million_usd')],
    },
    ...smallTest(small), ...computer, graded,
  }
}
