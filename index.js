import z from '@deepseek-ai/schemastery'

export const name = 'dsh-subagent-presets'
export const inject = ['tools', 'subagents']

const row = z.object({
  id: z.string().pattern(/^[a-z][a-z0-9_]{0,31}$/).required(),
  enabled: z.boolean().default(true),
  description: z.string().min(1).max(1000).pattern(/\S/).required(),
  prompt: z.string().max(16000).default(''),
  agentPreset: z.string().max(256).default(''),
  provider: z.string().max(256).default(''),
  model: z.string().max(512).default(''),
  reasoningEffort: z.string().max(128).default(''),
  maxTokens: z.number().step(1).min(0).max(2147483647).default(0),
})

export const Config = z.object({ presets: z.array(row).max(32).default([]).volatile() })

function delegation(ctx, preset, args, exec) {
  if (!exec.agent) throw new Error('Delegation requires a parent agent')
  if (!args || typeof args.prompt !== 'string' || !args.prompt.trim() ||
      typeof args.description !== 'string' || !args.description.trim() ||
      (args.name !== undefined && typeof args.name !== 'string') ||
      Object.keys(args).some(key => !['description', 'name', 'prompt'].includes(key))) {
    throw new Error('Provide a description, a prompt and optionally a child name')
  }
  const { provider, model, reasoningEffort, maxTokens, agentPreset, prompt } = preset
  if (!!provider !== !!model || (reasoningEffort && !model)) {
    throw new Error(`Invalid model settings for preset_${preset.id}`)
  }
  const agentOptions = {}
  if (model) {
    // An explicit route clears inherited effort even if it matches the parent.
    Object.assign(agentOptions, { provider, model, reasoningEffort: reasoningEffort || undefined })
  }
  if (maxTokens) agentOptions.maxTokens = maxTokens
  const maxDepth = ctx.subagents.resolveMaxDepth(undefined)
  return {
    provider: 'spawn', parent: exec.agent, signal: exec.signal, delivery: 'parent',
    label: args.description,
    ...(args.name === undefined ? {} : { name: args.name }),
    ...(agentPreset ? { agentPreset } : {}),
    ...(maxDepth === undefined ? {} : { maxDepth }),
    ...(Object.keys(agentOptions).length ? { agentOptions } : {}),
    prompt: [{ type: 'text', text: prompt.trim() ? `${prompt}\n\n${args.prompt}` : args.prompt }],
  }
}

function makeTool(ctx, preset, current) {
  const tool = {
    name: `preset_${preset.id}`,
    description: `${preset.description}\nStart an independent subagent. Its result is delivered to the parent.`,
    host: 'independent',
    parameters: {
      type: 'object', additionalProperties: false, required: ['description', 'prompt'],
      properties: {
        description: { type: 'string', description: 'Short task label in the user’s language.' },
        prompt: { type: 'string', description: 'Self-contained task, context and expected result.' },
        name: { type: 'string', description: 'Optional unique child name in this conversation.' },
      },
    },
    output: {
      schema: {
        type: 'object', additionalProperties: false, required: ['kind', 'name'],
        properties: { kind: { type: 'string', const: 'activation' }, name: { type: 'string' } },
      },
      render: (_, result) => [{ type: 'text', text: `started subagent ${result.name}` }],
      presentationMeta: (_, result) => ({ kind: result.kind, name: result.name }),
    },
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      if (current().get(tool.name) !== tool) throw new Error('Preset changed. Refresh the tool selection.')
      const started = await ctx.subagents.startActivation(delegation(ctx, preset, args, exec))
      return { kind: 'activation', name: started.name }
    },
  }
  return tool
}

export function apply(ctx, config) {
  // DSH re-reads this source for each tool snapshot. Preserve definition identity
  // within a revision and keep stale invocations from launching edited presets.
  let previous
  let definitions = new Map()
  function current() {
    const rows = config.presets.get()
    if (previous === rows) return definitions
    const fresh = new Map()
    const ids = new Set()
    for (const preset of rows) {
      if (ids.has(preset.id)) {
        // Never pick an arbitrary winner from a hand-edited duplicate pair.
        fresh.delete(`preset_${preset.id}`)
      } else if (preset.enabled) {
        const tool = makeTool(ctx, preset, current)
        fresh.set(tool.name, tool)
      }
      ids.add(preset.id)
    }
    previous = rows
    definitions = fresh
    return definitions
  }
  ctx.effect(() => ctx.tools.include({
    get: key => current().get(key),
    getAll: () => [...current().values()],
  }))
}
