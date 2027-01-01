/** The recorded name of the way a run worked, in plain words. */
const MODES: Record<string, string> = {
  subprocess: 'Our own runner: the model writes a program, and we run it',
  code_interpreter: "Azure's code interpreter: the model writes a program, and Azure runs it",
  sandbox: 'Our own runner: the model writes a program, and we run it in a container',
  agentic_sandbox: 'Our own runner: the model works step by step with tools in a container',
  json_renderer: 'The model describes the file, and our own program writes it',
  codex_foundry: 'The Codex command-line tool: the model works with commands',
}
export const howItWorked = (mode: string | null | undefined) => (mode ? MODES[mode] ?? mode : 'Not recorded')
