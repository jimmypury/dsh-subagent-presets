import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import test from 'node:test'
import * as plugin from '../index.js'

// Run against an installed DSH without writing a profile or starting a model.
const installation = process.env.DSH_INSTALL_DIR
const options = { skip: !installation && 'Set DSH_INSTALL_DIR to the DSH CLI package directory' }

async function setup(t, subagents) {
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
  ctx.provide('subagents', { resolveMaxDepth: () => 2, ...subagents })
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolsService)
  await ctx.plugin(native)
  const session = { header: {}, surface: { nodes: [] } }
  const agent = { session, options: {} }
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
  async function batch(calls) {
    const { results } = await ctx.tools.execute({
      agent, toolStep: ToolStep.capture(ctx.tools, agent), signal: new AbortController().signal,
      calls: calls.map(({ name, args }, i) => ({ type: 'tool-call', name, id: `call-${i}`, arguments: JSON.stringify(args) })),
    })
    return results.map(result => result.result)
  }
  return { ctx, agent, require, assemble, batch }
}

test('native guidance and preset policy coexist, and one preset can start three children concurrently', options, async t => {
  const launches = []
  let active = 0, peak = 0
  const { ctx, require, assemble, batch } = await setup(t, {
    maxActiveSubagents: 16,
    getProvider: name => ({ name, inheritsParentContext: name === 'fork', capabilities: { depthLimit: true, agentOptions: true } }),
    async startActivation(request) {
      launches.push(request)
      peak = Math.max(peak, ++active)
      await new Promise(resolve => setImmediate(resolve))
      active--
      return { name: request.name }
    },
  })
  const delegate = require('@deepseek-ai/dsh-tool-subagent')
  await ctx.plugin(delegate, { provider: 'spawn', modelSelection: true })
  await ctx.plugin(delegate, { provider: 'fork', toolName: 'subagent_fork' })
  const route = { provider: 'example', model: 'exploration-model', reasoningEffort: 'high' }
  const presets = [{ id: 'explorer', description: '只读探索本地项目', ...route }]
  const fiber = ctx.plugin(plugin, { presets })
  await fiber
  const text = await assemble()
  assert.match(text, /Start independent delegations with .*`subagent`.*`subagent_fork`/)
  assert.ok(text.indexOf('preset_explorer') > text.indexOf('Start independent delegations'))
  assert.match(text, /same preset.*parallel/)
  assert.match(text, /启动三个独立的 subagent.*capability requests/)
  assert.match(text, /explicitly requires the native `subagent` tool/)
  assert.match(text, /`provider`.*`model`.*`reasoning_effort`/)
  assert.doesNotMatch(text, /list_subagent_models/)
  const tasks = ['目录结构与架构', '依赖与构建配置', '测试与覆盖']
  const results = await batch(tasks.map((description, i) => ({
    name: 'preset_explorer', args: { name: `agent-${'abc'[i]}`, description, prompt: `只读分析${description}` },
  })))
  assert.deepEqual(results.map(r => r.value?.name), ['agent-a', 'agent-b', 'agent-c'])
  assert.equal(peak, 3)
  assert.equal(launches.length, 3)
  for (const request of launches) {
    assert.equal(request.provider, 'spawn')
    assert.deepEqual(request.agentOptions, route)
    assert.equal(request.prompt[0].text, `只读分析${request.label}`)
  }
  await fiber.update({ presets, delegationMode: 'off' })
  assert.match(await assemble(), /no longer apply/)
  assert.ok(ctx.tools.get('subagent'))
  assert.ok(ctx.tools.get('subagent_fork'))
})

test('DSH assembles, updates and withdraws the policy and enforces strict calls', options, async t => {
  const launches = []
  const { ctx, agent, assemble, batch } = await setup(t, {
    async startActivation(request) {
      launches.push(request)
      return { name: 'reviewer' }
    },
  })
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
  async function delegate(name = 'subagent', args = {}) {
    return (await batch([{ name, args }]))[0]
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
  await fiber.update({ presets, delegationMode: 'off' })
  assert.match(await assemble(), /no longer apply/)
  assert.ok(ctx.tools.get('preset_review', agent))
  assert.equal((await delegate()).isError, false)
  await fiber.update({ presets, delegationMode: 'strict' })
  assert.match(await assemble(), /Use only/)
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
  assert.equal(calls, 4)
})
