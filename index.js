import z from '@deepseek-ai/schemastery'

export const name = 'dsh-subagent-presets'
export const inject = ['tools', 'subagents', 'systemPrompt']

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

export const Config = z.object({
  presets: z.array(row).max(32).default([]).volatile(),
  delegationMode: z.union(['off', 'prefer', 'strict']).default('prefer').volatile(),
  explainChoice: z.boolean().default(true).volatile(),
})

function validRoute({ provider, model, reasoningEffort, agentPreset }) {
  return !!provider === !!model && (!reasoningEffort || !!model) &&
    [provider, model, reasoningEffort, agentPreset].every(id => id === id.trim())
}

function delegation(ctx, preset, args, exec) {
  if (!exec.agent) throw new Error('Delegation requires a parent agent')
  if (!args || typeof args.prompt !== 'string' || !args.prompt.trim() ||
      typeof args.description !== 'string' || !args.description.trim() ||
      (args.name !== undefined && typeof args.name !== 'string') ||
      Object.keys(args).some(key => !['description', 'name', 'prompt'].includes(key))) {
    throw new Error('Provide a description, a prompt and optionally a child name')
  }
  const { provider, model, reasoningEffort, maxTokens, agentPreset, prompt } = preset
  if (!validRoute(preset)) {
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

function delegationGuidance({ roles, names, mode }, explain) {
  const rules = [
    `Before delegating, match each task to the descriptions of these preset tools: ${roles.join(', ')}.`,
    'Prefer a matching preset for independent work. It applies the configured model and effort. Batch independent calls together and verify results.',
  ]
  if (mode === 'strict') {
    rules.push('Use only these presets for independent delegation. If none fits or a launch fails, do the work yourself or explain the limitation.')
  } else {
    rules.push('Honor explicit user choices of tool, role or model.')
    if (names.has('subagent')) {
      rules.push('Use subagent only when requested, no preset fits, or a preset cannot start. Evaluate the model and effort for each fallback, using only supported arguments' +
        (names.has('list_subagent_models') ? ' and checking list_subagent_models as needed.' : '.'))
    }
  }
  if (names.has('subagent_fork')) rules.push('Use subagent_fork when the child needs the conversation history.')
  if (explain) rules.push('Briefly state the task-based reason for the chosen tool or fallback in its description.')
  return rules.join(' ')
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

  function selection(scope, session, toolStep) {
    const mode = config.delegationMode.get()
    const header = session?.header ?? scope?.session?.header
    if (mode === 'off' || header?.origin === 'subagent' || header?.delegationDepth > 0 ||
        scope?.options?.subagentDepth > 0) return

    // Match the step's actual declarations. A scoped tool may shadow a preset
    // by name, and an execution host may wrap it while retaining its origin.
    const tools = toolStep && toolStep.agent === scope ? toolStep.declarations : ctx.tools.getAll(scope)
    const visible = new Map(tools.map(tool => [tool.name, tool.origin ?? tool]))
    const definitions = current()
    const roles = []
    for (const preset of config.presets.get()) {
      const key = `preset_${preset.id}`
      if (definitions.has(key) && visible.get(key) === definitions.get(key) && validRoute(preset)) roles.push(key)
    }
    if (roles.length) return { roles, names: visible, mode }
  }

  ctx.effect(() => ctx.systemPrompt.section({
    name: 'dsh-subagent-presets:delegation',
    order: ctx.systemPrompt.getSectionOrder('TOOL_SUBAGENT') + 1,
    interpolate: false,
    text({ scope, session, toolStep }) {
      const available = selection(scope, session, toolStep)
      return available ? delegationGuidance(available, config.explainChoice.get()) : ''
    },
  }))
  ctx.effect(() => ctx.tools.guard(exec => {
    if (exec.name !== 'subagent' || !exec.agent || config.delegationMode.get() !== 'strict') return
    const available = selection(exec.agent, exec.agent.session, exec.toolStep)
    if (available) return `Strict preset mode blocks subagent. Use a matching preset (${available.roles.join(', ')}) or handle the task directly.`
  }))
}
