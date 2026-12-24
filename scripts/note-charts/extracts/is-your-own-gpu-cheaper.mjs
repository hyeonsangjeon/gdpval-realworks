// A small model on a rented GPU against eleven paid APIs: speed tests of November 11, 14 and 16, 2026, the APIs on
// November 12 and the ways of training on November 13. Only totals leave this file. The exam questions are CC BY-NC 2.0,
// so no question, no right option and no question id may stand in the data file.
const R = 'quantization/results/kormedmcqa_midm'
const EVALS = ['A_bf16', 'base', 'B_int4_ptq', 'C_int4_qat'].map((name) => `${R}/eval_vllm_${name}_seed42_h100.json`)
const SERVED = ['A_bf16', 'B_int4_ptq'].flatMap((name) => ['mcqa_cacheoff', 'mcqa_cacheon', 'decode128_cacheon'].map((kind) => `${R}/online_${name}_${kind}_seed42_h100.json`))
const TOGETHER = ['A_bf16', 'B_int4_ptq'].map((name) => `${R}/bench_${name}_seed42_h100.json`)
const AGAIN = ['1_lora', '1_lora_unsloth', 'r1_lora'].map((name) => `${R}/steps_rerun/4_eval_${name}_test.json`)
export const reads = {
  'tune-shrink-serve': [...EVALS, ...SERVED, ...TOGETHER, ...AGAIN, `${R}/managed`, `${R}/sweep`, `${R}/unsloth_A`, `${R}/qat_control/eval_printouts.txt`, `${R}/artifact_sizes.json`, `${R}/prompt_shared_prefix.json`, `${R}/A_train_seed42.json`],
}

/** The ways of training in the order of the document that plans them, and what each one changed. */
const CHANGES = { s0_seed43: 'seed', s1_ep4: 'four-rounds', s2_perm4: 'options-shuffled', 's3_lr1e-4': 'smaller-steps', 's4_lr4e-4': 'larger-steps', s5_roles_t2: 'smaller-exams-more-often', s8_self_explain: 'own-explanations' }

const must = (condition, message) => { if (!condition) throw new Error(message) }
const round = (value, digits) => Number(value.toFixed(digits))
const count = (items, holds) => items.filter(holds).length
const rightOf = (record) => new Map(record.items.map((item) => [item.id, item.correct === 1]))
/** Of the same questions: right before and wrong now, and the other way round. */
function pairs(before, now) {
  must(before.size === now.size && [...before.keys()].every((id) => now.has(id)), 'the two were not asked the same questions')
  const ids = [...before.keys()]
  return [count(ids, (id) => before.get(id) && !now.get(id)), count(ids, (id) => !before.get(id) && now.get(id))]
}
/** How often chance alone splits this many changes at least as unevenly (the exact test of McNemar). */
function byChance([lost, won]) {
  let [ways, some] = [1n, 0n]
  for (let index = 0; index <= Math.min(lost, won); index += 1) { some += ways; ways = (ways * BigInt(lost + won - index)) / BigInt(index + 1) }
  return Math.min(1, Number((some * 2n * 10n ** 9n) / 2n ** BigInt(lost + won)) / 1e9)
}
/** The 95% range of a share, in questions (Wilson). */
function range(right, asked) {
  const [z, share] = [1.959963984540054, right / asked]
  const wide = 1 + (z * z) / asked
  const [centre, half] = [share + (z * z) / (2 * asked), z * Math.sqrt((share * (1 - share)) / asked + (z * z) / (4 * asked * asked))]
  return [-1, 1].map((side) => Math.round((asked * (centre + side * half)) / wide))
}

export function take({ 'tune-shrink-serve': records }) {
  const read = (path) => records.json(`${R}/${path}`)
  const [ours, untrained, small, trainedSmall] = EVALS.map(records.json)
  const asked = ours.items.length
  must(asked === 3009 && ours.n_correct === count(ours.items, (item) => item.correct === 1), 'the total of our model is not that of its items')

  // One line for each number of questions sent at a time.
  const steps = (name, kind) => {
    const { config, generated_at: at, results } = read(`online_${name}_${kind}_seed42_h100.json`)
    must(results.every((one) => one.completed === 256 && one.failed === 0), `${name} ${kind}: a question got no answer`)
    must(Boolean(config.fresh_per_level) === (kind !== 'decode128_cacheon') && at.startsWith(config.fresh_per_level ? '2026-11-14' : '2026-11-11'), `${name} ${kind}: another run than the text says`)
    return results
  }
  const served = (name, kind) => steps(name, kind).map((one) => ({ at_once: one.concurrency, per_second: one.request_throughput_rps, first_word_s: one.ttft_s.p50, first_word_99_s: one.ttft_s.p99, whole_s: one.e2e_s.p50, whole_99_s: one.e2e_s.p99, in_time: one.goodput.met }))
  const long = ['A_bf16', 'B_int4_ptq'].map((name) => steps(name, 'decode128_cacheon'))
  const alone = ['A_bf16', 'B_int4_ptq'].map((name) => ['mcqa_cacheoff', 'mcqa_cacheon', 'decode128_cacheon'].map((kind) => round(1000 * steps(name, kind)[0].ttft_s.p50, 1)))
  const together = TOGETHER.map(records.json)
  const prefix = read('prompt_shared_prefix.json')

  // Ten timings of the same 3,009 questions with a model of this size, whatever its training: files with a clock, and four lines a program printed.
  const clocks = [ours, read('unsloth_A/eval_vllm_A_bf16_seed42_h100.json'), untrained].map((one) => one.wall_seconds)
  const later = AGAIN.map((path) => records.json(path).seconds)
  const printed = records.text(`${R}/qat_control/eval_printouts.txt`).split('\n== ').filter((block) => /_bf16 · test/.test(block)).map((block) => round(asked / Number(block.match(/초당 ([\d.]+)문항/)[1]), 2))
  must(printed.length === 4, 'four printed timings')

  const mine = rightOf(ours)
  const managed = records.list(`${R}/managed`).filter((path) => path.includes('/eval_managed_')).map(records.json)
  const costOf = ({ prices_usd_per_1m: price }) => ({ usage }) => (usage.prompt * price.input + usage.completion * price.output) / 1e6
  const apis = managed.map((record) => {
    const { items } = record
    const [right, dollars] = [count(items, (item) => item.correct === 1), (1000 * items.map(costOf(record)).reduce((sum, one) => sum + one, 0)) / asked]
    const [low, high] = range(right, asked)
    const [onlyOurs, onlyApi] = pairs(mine, rightOf(record))
    must(record.measured_at_utc.startsWith('2026-11-12') && record.request.max_completion_tokens === 2048 && record.request.reasoning_effort === null, `${record.deployment}: asked in another way`)
    return { model: record.deployment, dollars: round(dollars, 4), right, low, high, only_ours: onlyOurs, only_api: onlyApi, refused: count(items, (item) => item.error !== null), cut: count(items, (item) => item.finish_reason === 'length'), in_2_s: count(items, (item) => item.error === null && item.latency_s <= 2) }
  }).sort((a, b) => b.right - a.right)
  // Every error on record is a request that was sent back (HTTP 400). docs/talk/04_cost_en.md says that the content check did it. For two of the models only the beginning of the message was kept, so it is not in their records.
  const refusedBy = new Map()
  for (const { items } of managed) for (const { id, error, pred } of items) if (error !== null) {
    must(error.startsWith('HTTP 400: ') && pred === null, 'an error of another kind')
    refusedBy.set(id, (refusedBy.get(id) ?? 0) + 1)
  }

  // Each way of training against the present model, on the same 1,059 questions, all measured the same way.
  const summary = read('sweep/summary_dev.json')
  const present = rightOf(read(summary.reference_lora_path))
  const rows = Object.entries(CHANGES).map(([name, change]) => {
    const { final_step: end, picked } = summary.arms[name]
    const [atEnd, atBest] = [end, picked].map((one) => pairs(present, rightOf(read(one.file))))
    return { change, lost: atEnd[0], won: atEnd[1], p: round(byChance(atEnd), 2), picked: atBest }
  })
  must(Object.keys(summary.arms).length === rows.length, 'a way of training is missing')

  const sizes = read('artifact_sizes.json').models
  return {
    price: { gpu_hour: ours.prices_usd_per_hour.ondemand, gpu_hour_spot: ours.prices_usd_per_hour.spot, apis_read_on: [...new Set(managed.map((record) => record.price_source.match(/read (\d{4}-\d\d-\d\d)$/)[1]))].join() },
    served: { questions: 256, original_not_reused: served('A_bf16', 'mcqa_cacheoff'), original_reused: served('A_bf16', 'mcqa_cacheon'), compressed_not_reused: served('B_int4_ptq', 'mcqa_cacheoff'), compressed_reused: served('B_int4_ptq', 'mcqa_cacheon') },
    at_once: { questions: asked, original_seconds: ours.wall_seconds, original_loading_seconds: ours.load_seconds, compressed_seconds: small.wall_seconds, every_timing_of_the_original_size: [...clocks, ...later, ...printed] },
    long_answers: {
      together: together[0].sweep.map((one) => one.batch), original_seconds: together[0].sweep.map((one) => one.elapsed_s), compressed_seconds: together[1].sweep.map((one) => one.elapsed_s),
      served_at_once: long[0].map((one) => one.concurrency), original_per_second: long[0].map((one) => one.request_throughput_rps), compressed_per_second: long[1].map((one) => one.request_throughput_rps),
    },
    first_word: {
      original: alone[0], compressed: alone[1], without_a_server: together.map((one) => round(1000 * one.latency_single_stream.ttft_p50_s, 1)),
      ...Object.fromEntries(['original', 'compressed'].flatMap((name, model) => [['middle', 'p50'], ['slowest_in_100', 'p99']].map(([key, which]) => [`${key}_${name}_ms`, long[model].map((one) => round(1000 * one.ttft_s[which], 1))]))),
      shared_tokens: prefix.shared_prefix_tokens, tokens_of_a_question: prefix.prompt_tokens_mean,
    },
    size_gib: { original: round(sizes.bf16_lora_merged.gib, 2), compressed: round(sizes.int4_ptq_tile_packed.gib, 2) },
    right: { original: ours.n_correct, before_the_training: untrained.n_correct, before_the_training_seconds: untrained.wall_seconds, compressed: small.n_correct, compressed_pairs: pairs(mine, rightOf(small)), compressed_and_trained: trainedSmall.n_correct, training_seconds: read('A_train_seed42.json').train_seconds },
    apis,
    apis_at_once: { least: Math.min(...managed.map((record) => record.concurrency)), most: Math.max(...managed.map((record) => record.concurrency)) },
    refused_questions: { different: refusedBy.size, by_every_api: count([...refusedBy.values()], (times) => times === managed.length), right_in_our_model: count([...refusedBy.keys()], (id) => mine.get(id)) },
    recipes: { questions: present.size, present_right: count([...present.values()], Boolean), bar: { points: summary.rule.gate_pt, p: summary.rule.gate_p, questions: Math.ceil((present.size * summary.rule.gate_pt) / 100) }, scores_looked_at: summary.dev_scorings_looked_at, rows },
  }
}

export const byHand = {}
