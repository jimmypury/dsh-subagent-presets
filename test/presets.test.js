import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, Config } from '../index.js'

const preset = { id: 'review', description: 'Review a diff' }
const args = { name: 'reviewer', description: 'Inspect changes', prompt: 'Check the API.' }
const exec = { agent: { id: 42 }, signal: new AbortController().signal }

function harness(initial) {
  let rows, source, dispose
  const calls = []
  const save = presets => { rows = Config({ presets }).presets.get() }
  save(initial)
  apply({
    effect(run) { dispose = run() },
    tools: { include(value) { source = value; return () => { source = null } } },
    subagents: {
      resolveMaxDepth: () => 3,
      async startActivation(request) { calls.push(request); return { name: 'reviewer' } },
    },
  }, { presets: { get: () => rows } })
  return { save, calls, dispose, get: () => source?.get('preset_review'), all: () => source.getAll() }
}

test('new installation registers no tools and removes the source on unload', () => {
  const h = harness()
  assert.deepEqual(h.all(), [])
  h.save([preset])
  assert.equal(h.get(), h.all()[0])
  h.dispose()
  assert.equal(h.get(), undefined)
})

test('plain spawn inherits the parent and uses native delivery, depth and cancellation', async () => {
  const h = harness([preset])
  const tool = h.get()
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
