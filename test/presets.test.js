import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, Config } from '../index.js'

const preset = { id: 'review', description: 'Review a diff' }
const args = { name: 'reviewer', description: 'Inspect changes', prompt: 'Check the API.' }
const exec = { agent: { id: 42 }, signal: new AbortController().signal }

function harness(initial, options = {}) {
  let config, source, section, guard
  const calls = []
  const disposers = []
  const save = (presets, settings = options) => { config = Config({ presets, ...settings }) }
  save(initial)
  const native = [
    { name: 'subagent', parameters: { properties: { provider: {}, model: {}, reasoning_effort: {} } } },
    { name: 'subagent_fork' }, { name: 'list_subagent_models' },
  ]
  const all = () => source.getAll()
  apply({
    effect(run) { disposers.push(run()) },
    tools: {
      include(value) { source = value; return () => { source = null } },
      getAll(scope) { return scope?.tools ?? [...native, ...all()] },
      guard(value) { guard = value; return () => { guard = null } },
    },
    systemPrompt: {
      getSectionOrder(key) { assert.equal(key, 'TOOL_SUBAGENT'); return 2800 },
      section(value) { section = value; return () => { section = null } },
    },
    subagents: {
      resolveMaxDepth: () => 3,
      async startActivation(request) { calls.push(request); return { name: 'reviewer' } },
    },
  }, Object.fromEntries(Object.keys(config).map(key => [key, { get: () => config[key].get() }])))
  return {
    save, calls, get: () => source?.get('preset_review'), all,
    dispose: () => disposers.reverse().forEach(fn => fn()),
    guidance: (context = {}) => section?.text(context),
    denial: (overrides = {}) => guard?.({ ...exec, name: 'subagent', ...overrides }),
  }
}

test('new installation registers no tools and removes the source on unload', () => {
  const h = harness()
  assert.deepEqual(h.all(), [])
  assert.equal(h.guidance(), '')
  h.save([preset])
  assert.equal(h.get(), h.all()[0])
  h.dispose()
  assert.equal(h.get(), undefined)
  assert.equal(h.guidance(), undefined)
  assert.equal(h.denial(), undefined)
})

test('legacy configs prefer enabled roles, with user choice, discovery and fork guidance', () => {
  const h = harness([{ ...preset, prompt: 'secret', provider: 'private', model: 'hidden' },
    { ...preset, id: 'other', enabled: false }])
  const text = h.guidance()
  assert.match(text, /use a matching preset by default/i)
  assert.match(text, /preset_review/)
  assert.match(text, /explicit user/)
  assert.match(text, /list_subagent_models/)
  assert.match(text, /subagent_fork/)
  assert.match(text, /fallback reason/)
  assert.doesNotMatch(text, /preset_other|secret|private|hidden/)
  assert.equal(h.denial(), undefined)
  h.save([{ ...preset, id: 'custom' }], { explainChoice: false })
  assert.match(h.guidance(), /preset_custom/)
  assert.doesNotMatch(h.guidance(), /preset_review|fallback reason|description field/)
  h.save([preset], { delegationMode: 'off' })
  assert.equal(h.guidance(), '')
  assert.ok(h.get())
  assert.equal(h.denial(), undefined)
  assert.throws(() => harness([], { delegationMode: 'unknown' }))
})

test('prefer distinguishes generic parallel work and tool checks from an explicit native call', () => {
  const h = harness([preset])
  const text = h.guidance()
  assert.match(text, /subagents.*子代理.*子智能体/)
  assert.match(text, /availability check.*does not select a launcher/i)
  assert.match(text, /same preset.*parallel/i)
  assert.match(text, /explicitly requires the native `subagent` tool/)
  assert.match(text, /no preset (fits|matches).*fails to start/)
  assert.doesNotMatch(text, /only when requested/i)
  assert.match(text, /provider.*model.*reasoning_effort/)
  assert.equal(h.denial(), undefined)
})

test('fallback advice follows native capabilities and visible discovery tools', () => {
  const h = harness([preset])
  const native = properties => ({ name: 'subagent', parameters: { properties } })
  const guidance = (...tools) => h.guidance({ scope: { tools: [h.get(), ...tools] } })
  for (const properties of [{}, { provider: {} }, { model: {} }]) {
    const fixed = guidance(native(properties), { name: 'list_subagent_models' })
    assert.doesNotMatch(fixed, /list_subagent_models|`provider`|`model`|reasoning_effort|subagent_fork/)
  }
  const wrapped = { ...native({}), origin: native({ provider: {}, model: {} }) }
  assert.doesNotMatch(guidance(wrapped), /`provider`|`model`/)
  const selectable = guidance(native({ provider: {}, model: {} }))
  assert.match(selectable, /`provider`.*`model`/)
  assert.doesNotMatch(selectable, /list_subagent_models|reasoning_effort/)
  assert.doesNotMatch(guidance({ name: 'subagent_fork' }), /native `subagent`|fallback reason/)
  h.save([preset], { delegationMode: 'strict' })
  assert.doesNotMatch(h.guidance(), /native `subagent`|fallback reason|`provider`|reasoning_effort/)
})

test('guidance respects captured declarations, restrictions, shadowing and host wrappers', () => {
  const h = harness([preset, { ...preset, id: 'fix' }])
  const scope = { tools: [] }
  assert.equal(h.guidance({ scope }), '')
  const toolStep = { agent: scope, declarations: [{ name: 'preset_review', origin: h.get() }, { name: 'preset_fix' }] }
  const text = h.guidance({ scope, toolStep })
  assert.match(text, /preset_review/)
  assert.doesNotMatch(text, /preset_fix|subagent_fork|list_subagent_models|native `subagent`|fallback|`provider`|reasoning_effort/)
  assert.equal(h.guidance({ scope: { tools: [] }, toolStep }), '')
  h.save([{ ...preset, model: 'other', provider: 'p' }])
  assert.equal(h.guidance({ scope, toolStep }), '')
})

test('strict mode denies only direct generic delegation from the main agent with visible presets', () => {
  const h = harness([preset], { delegationMode: 'strict' })
  assert.match(h.guidance(), /Use only/)
  assert.doesNotMatch(h.guidance(), /list_subagent_models|native `subagent`|fallback/)
  assert.match(h.denial(), /preset_review/)
  assert.equal(h.denial({ name: 'subagent_fork' }), undefined)
  assert.equal(h.denial({ name: 'preset_review' }), undefined)
  assert.equal(h.denial({ agent: undefined }), undefined)
  assert.equal(h.denial({ agent: { tools: [] } }), undefined)
  assert.equal(h.denial({ toolStep: { agent: exec.agent, declarations: [{ name: 'subagent' }] } }), undefined)
  for (const agent of [{ session: { header: { origin: 'subagent' } } },
    { session: { header: { delegationDepth: 1 } } }, { options: { subagentDepth: 2 } }]) {
    assert.equal(h.guidance({ scope: agent, session: agent.session }), '')
    assert.equal(h.denial({ agent }), undefined)
  }
  h.save([preset], { delegationMode: 'prefer' })
  assert.equal(h.denial(), undefined)
})

test('strict policy withdraws when no usable role remains', () => {
  const h = harness([preset], { delegationMode: 'strict' })
  for (const rows of [[], [preset, preset], [{ ...preset, enabled: false }],
    [{ ...preset, model: 'm' }], [{ ...preset, provider: 'p', model: ' m' }], [{ ...preset, reasoningEffort: 'high' }]]) {
    h.save(rows)
    assert.equal(h.guidance(), '')
    assert.equal(h.denial(), undefined)
  }
})

test('plain spawn inherits the parent and uses native delivery, depth and cancellation', async () => {
  const h = harness([preset])
  const tool = h.get()
  assert.equal(tool.isConcurrencySafe(args), true)
  const result = await tool.execute(args, exec)
  assert.deepEqual(h.calls, [{ provider: 'spawn', delivery: 'parent', signal: exec.signal,
    parent: exec.agent, label: args.description, name: args.name, maxDepth: 3,
    prompt: [{ type: 'text', text: args.prompt }] }])
  assert.deepEqual(result, { kind: 'activation', name: 'reviewer' })
  assert.deepEqual(tool.output.presentationMeta(args, result), result)
})

test('model, effort, role, token cap and base preset apply to the child only', async () => {
  const route = { provider: 'example', model: 'group/model', reasoningEffort: 'high', maxTokens: 8192 }
  const h = harness([{ ...preset, ...route, agentPreset: 'standard', prompt: 'Inspect only.' }])
  assert.ok(h.get().description.includes(preset.description))
  assert.ok(!JSON.stringify(h.get()).includes('Inspect only.'))
  await h.get().execute(args, exec)
  assert.equal(h.calls[0].agentPreset, 'standard')
  assert.deepEqual(h.calls[0].agentOptions, route)
  assert.equal(h.calls[0].prompt[0].text, 'Inspect only.\n\nCheck the API.')
})

test('explicit model without effort clears the parent effort', async () => {
  const h = harness([{ ...preset, provider: 'p', model: 'm' }])
  await h.get().execute(args, exec)
  assert.deepEqual(h.calls[0].agentOptions, { provider: 'p', model: 'm', reasoningEffort: undefined })
})

test('revisions, disabling and duplicate IDs cannot launch a stale tool', async () => {
  const h = harness([preset])
  const old = h.get()
  h.save([{ ...preset, enabled: false }])
  assert.equal(h.get(), undefined)
  await assert.rejects(old.execute(args, exec), /changed/)
  h.save([preset, preset])
  assert.equal(h.get(), undefined)
  h.save([])
  assert.deepEqual(h.all(), [])
  assert.equal(h.calls.length, 0)
})

test('callers cannot override settings or bypass the parent requirement', async () => {
  const h = harness([preset])
  for (const key of ['model', 'provider', 'agent_preset', 'reasoning_effort', 'maxDepth']) {
    await assert.rejects(h.get().execute({ ...args, [key]: 'other' }, exec))
  }
  await assert.rejects(h.get().execute(args, {}))
  for (const partial of [{ model: 'm' }, { provider: 'p' }, { reasoningEffort: 'high' }]) {
    h.save([{ ...preset, ...partial }])
    await assert.rejects(h.get().execute(args, exec), /model settings/)
  }
  assert.equal(h.calls.length, 0)
})

test('the settings schema enforces field and list limits', () => {
  for (const invalid of [{ id: 'bad-name' }, { description: ' ' }, { prompt: 'x'.repeat(16001) }, { maxTokens: -1 }, { maxTokens: 1.2 }]) {
    assert.throws(() => harness([{ ...preset, ...invalid }]))
  }
  assert.throws(() => harness(Array(33).fill(preset)))
})
