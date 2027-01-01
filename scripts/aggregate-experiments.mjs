#!/usr/bin/env node

/**
 * aggregate-experiments.mjs
 *
 * batch-runner/experiments/*.yaml + the template of its way of running in batch-runner/prompts/
 * → public/generated/prompt-architecture.json
 */

import { readdir, readFile, writeFile, mkdir } from 'fs/promises';
import { join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { parse as parseYaml } from 'yaml';

const ROOT = new URL('..', import.meta.url).pathname;
const EXPERIMENTS_DIR = join(ROOT, 'batch-runner', 'experiments');
const PROMPTS_DIR = join(ROOT, 'batch-runner', 'prompts');
const OUTPUT_DIR = join(ROOT, 'public', 'generated');

export function normalizeExecutionMetrics(value) {
  return value && typeof value === 'object' && value.enabled === true
    ? { enabled: true }
    : null;
}

export function normalizeAgenticConfig(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const limits = value.limits && typeof value.limits === 'object' && !Array.isArray(value.limits)
    ? Object.fromEntries(Object.entries(value.limits).filter(([key, item]) => (
        [
          'max_api_attempts', 'max_model_iterations', 'max_output_tokens',
          'max_input_tokens', 'max_cumulative_output_tokens', 'max_task_seconds',
          'max_cost_usd', 'max_tool_calls', 'max_run_python', 'max_run_ffmpeg',
          'max_inspect_artifacts', 'max_finalize', 'max_identical_errors',
        ].includes(key) && (typeof item === 'number' || typeof item === 'string')
      )))
    : null;
  const pricingTable = value.pricing_table && typeof value.pricing_table === 'object'
    && !Array.isArray(value.pricing_table) && typeof value.pricing_table.sha256 === 'string'
    ? { sha256: value.pricing_table.sha256 }
    : null;
  const normalized = {
    ...(value.compute_transport === 'remote' ? { compute_transport: 'remote' } : {}),
    ...(typeof value.image === 'string' ? { image: value.image } : {}),
    ...(typeof value.verifier_image === 'string' ? { verifier_image: value.verifier_image } : {}),
    ...(typeof value.memory_gb === 'number' ? { memory_gb: value.memory_gb } : {}),
    ...(typeof value.cpus === 'number' ? { cpus: value.cpus } : {}),
    ...(limits && Object.keys(limits).length ? { limits } : {}),
    ...(pricingTable ? { pricing_table: pricingTable } : {}),
  };
  return Object.keys(normalized).length ? normalized : null;
}

/**
 * A key the experiment file never states is published as null, not as a number.
 *
 * batch-runner/core/experiment_config.py is what actually runs these files, and
 * where a key is absent it supplies its own default: execution.max_retries 3
 * (:291), qa.max_retries 2 (:357), qa.min_score 6 (:359). Defaulting to 5, 1 and
 * 5 here printed a number that was in neither the file nor the run.
 * resume_max_rounds already said null; these now say it too.
 */
export function buildQaPrompt(qa) {
  const source = qa || {};
  if (!source.enabled) return { enabled: false, content: null };
  return {
    enabled: true,
    min_score: source.min_score ?? null,
    max_retries: source.max_retries ?? null,
    content: source.prompt || '',
  };
}

export function buildExecutionConfig(execution) {
  const source = execution || {};
  const metrics = normalizeExecutionMetrics(source.metrics);
  const agentic = normalizeAgenticConfig(source.agentic);
  return {
    mode: source.mode || 'subprocess',
    tokens: source.tokens || null,
    timeout: source.timeout || null,
    resume_max_rounds: source.resume_max_rounds ?? null,
    max_retries: source.max_retries ?? null,
    install_libreoffice: source.install_libreoffice || false,
    ...(metrics ? { metrics } : {}),
    ...(agentic ? { agentic } : {}),
  };
}

/**
 * The template that each way of running puts around a task (DEFAULT_PROMPT in
 * batch-runner/core/subprocess_runner.py, code_interpreter.py and
 * sandbox_runner.py). The Codex command-line tool gets no template: it is given
 * the experiment's own system text and then the task (codex_runner.py).
 */
export const TEMPLATES = {
  subprocess: 'subprocess_occupation_codegen.yaml',
  code_interpreter: 'code_interpreter_occupation_codegen.yaml',
  sandbox: 'sandbox_occupation_codegen.yaml',
};

async function main() {
  console.log('📦 Aggregating experiment prompt architectures...');
  const templates = new Map(await Promise.all(Object.values(TEMPLATES).map(async (file) => [file, parseYaml(await readFile(join(PROMPTS_DIR, file), 'utf-8'))])));
  const files = (await readdir(EXPERIMENTS_DIR))
    .filter(f => f.startsWith('exp') && f.endsWith('.yaml') && !f.includes('smoke'))
    .sort();

  const experiments = [];
  for (const file of files) {
    const expData = parseYaml(await readFile(join(EXPERIMENTS_DIR, file), 'utf-8'));
    const shortId = file.match(/^(exp\d+)/)?.[1];
    if (!shortId) continue;
    const condition = expData.condition_a || {};
    const prompt = condition.prompt || {};
    const settings = buildExecutionConfig(expData.execution);
    const source = TEMPLATES[settings.mode] ?? null;
    const template = templates.get(source);

    experiments.push({
      exp_id: expData.experiment?.id || file.replace('.yaml', ''),
      short_id: shortId,
      experiment_name: expData.experiment?.name || '',
      description: expData.experiment?.description || '',
      created_at: expData.experiment?.created_at || '',
      prompt_architecture: {
        system: {
          // Only a run without a template hands its own system text to the model (prompt_loader.py).
          source: source ?? file,
          content: (template ? template.system_message : prompt.system) || '',
          experiment_system: prompt.system || null,
        },
        user_prompt: {
          prefix: prompt.prefix || null,
          body: prompt.body || null,
          codegen_core: template ? { source, content: template.user_prompt || '' } : null,
          suffix: prompt.suffix
            ? { source: file, content: prompt.suffix }
            : null,
        },
        qa_prompt: buildQaPrompt(condition.qa),
        execution_config: settings,
      },
    });
  }

  experiments.sort((a, b) => a.short_id.localeCompare(b.short_id));
  await mkdir(OUTPUT_DIR, { recursive: true });
  const output = { experiments, _generated: new Date().toISOString() };
  const outputPath = join(OUTPUT_DIR, 'prompt-architecture.json');
  await writeFile(outputPath, JSON.stringify(output, null, 2));
  console.log(`   ✅ ${outputPath} (${experiments.length} experiments, ${(Buffer.byteLength(JSON.stringify(output, null, 2)) / 1024).toFixed(1)}KB)`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch(err => { console.error('❌ Aggregation failed:', err); process.exit(1); });
}
