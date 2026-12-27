import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import test from 'node:test'
import * as plugin from '../index.js'

// Run against an installed DSH without writing a profile or starting a model.
const installation = process.env.DSH_INSTALL_DIR
test('DSH assembles, updates and withdraws the policy and enforces strict calls', {
  skip: !installation && 'Set DSH_INSTALL_DIR to the DSH CLI package directory',
}, async t => {
  const require = createRequire(join(installation, 'package.json'))
  const { Context } = require('@deepseek-ai/cordis')
  const { SystemPrompt } = require('@deepseek-ai/dsh-system-prompt')
  const { ToolsService } = require('@deepseek-ai/dsh-tools')
  const { ToolStep } = require('@deepseek-ai/dsh-tools/pipeline')
  const native = require('@deepseek-ai/dsh-tool-registry-native')
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  let projection, state
  ctx.provide('sessionProjections', {
    async register(definition) {
      projection = definition
      state = projection.init()
      return { stateOf: () => state }
    },
  })
  const launches = []
  ctx.provide('subagents', {
    resolveMaxDepth: () => 2,
    async startActivation(request) {
      launches.push(request)
      return { name: 'reviewer' }
    },
  })
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolsService)
  await ctx.plugin(native)
  const session = { header: {}, surface: { nodes: [] } }
  const agent = { session, options: {} }
  const route = { provider: 'example', model: 'review-model', reasoningEffort: 'high' }
  const presets = [{ id: 'review', description: 'Review {{code}}', prompt: 'Private instructions', ...route }]
  const fiber = ctx.plugin(plugin, { presets })
  await fiber
  let calls = 0
  ctx.tools.register({
    name: 'subagent', description: 'Delegate', parameters: { type: 'object', properties: {} },
    output: { schema: { type: 'string' }, render: () => [] },
    async execute() { calls++; return 'started' },
  })
  async function assemble() {
    const toolStep = ToolStep.capture(ctx.tools, agent)
    const prompt = await ctx.systemPrompt.assemble({ scope: agent, session, toolStep })
    const updates = prompt.systemUpdates(false)
    for (const { message } of updates) {
      state = projection.apply(state, { type: 'system/message', data: { message } })
      session.surface.nodes.push(session.surface.nodes.length)
    }
    return updates.flatMap(({ message }) => message.content.map(block => block.text)).join('\n')
  }
  async function delegate(name = 'subagent', args = {}) {
    const { results } = await ctx.tools.execute({
      agent, toolStep: ToolStep.capture(ctx.tools, agent), signal: new AbortController().signal,
      calls: [{ type: 'tool-call', name, id: 'call', arguments: JSON.stringify(args) }],
    })
    return results[0].result
  }

  const first = await assemble()
  assert.match(first, /preset_review/)
  assert.doesNotMatch(first, /Private instructions/)
  assert.equal(await assemble(), '')
  assert.equal((await delegate()).isError, false)
  await fiber.update({ presets, delegationMode: 'strict' })
  assert.match(await assemble(), /Use only/)
  const denied = await delegate()
  assert.equal(denied.isError, true)
  assert.match(denied.error.message, /Strict preset mode/)
  assert.equal(calls, 1)
  const delegated = await delegate('preset_review', { description: 'Review API', prompt: 'Check changes.' })
  assert.equal(delegated.isError, false)
  assert.deepEqual(launches[0].agentOptions, route)
  assert.equal(launches[0].prompt[0].text, 'Private instructions\n\nCheck changes.')
  await fiber.update({ presets: [], delegationMode: 'strict' })
  assert.match(await assemble(), /no longer apply/)
  assert.equal(ctx.tools.get('preset_review', agent), undefined)
  assert.equal((await delegate()).isError, false)
  await fiber.update({ presets, delegationMode: 'strict' })
  assert.match(await assemble(), /preset_review/)
  await fiber.dispose()
  assert.match(await assemble(), /no longer apply/)
  assert.equal(ctx.tools.get('preset_review', agent), undefined)
  assert.equal((await delegate()).isError, false)
  assert.equal(calls, 3)
})
