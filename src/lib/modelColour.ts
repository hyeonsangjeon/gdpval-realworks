/** The colour of a model, the same on every page: `--model-gpt-6-astra`. A model that has none yet is grey. */
export const modelColour = (model: string) => `var(--model-${model.replace(/[^\w-]/g, '-')}, hsl(var(--dash-text-muted)))`
