import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// Capture the browser module entry, then exercise the registered components
// with React and the same session selectors used by the DSH slot renderer.
let client
globalThis.window = { __ModuleLoader__: { load: module => { client = module } } }
try { await import('../client.js') } finally { delete globalThis.window }

const header = 'conversation.session.header.actions'
const details = 'conversation.session.panel.activity.item.details'
const lastUsed = { provider: 'p', model: 'auto/model', reasoningEffort: 'high' }
const selection = { lastUsed, next: { provider: 'p', model: 'pending' } }
const groups = [
  { id: 'another', models: [{ id: 'auto/model', name: 'Wrong provider' }] },
  { id: 'p', models: [{ id: 'auto/model', name: 'Display name' }] },
]

function setup(catalog = groups) {
  const entries = new Map()
  let languages
  const plugin = client.factory(createRequire(import.meta.url))
  plugin.apply({
    effect: run => run(),
    locale: { register(_, translations) { languages = translations } },
    configForms: { get: () => ({}) },
    get(key) {
      assert.equal(key, 'modelDirectories')
      return catalog && { directoryFor(sessionId) {
        assert.equal(sessionId, 'open')
        return { store: { getSnapshot: () => ({ groups: catalog }) } }
      } }
    },
    slots: {
      inject: (_, mount) => mount(),
      register(options, component) { entries.set(options.name, { options, component }) },
    },
  })
  assert.equal(entries.get(details).options.key, 'subagents')
  assert.equal(entries.get(header).options.id, 'dsh-subagent-presets')
  assert.equal(entries.size, 3)
  return (slot, props, locale = 'zh') => {
    const { component, options } = entries.get(slot)
    const { hooks } = options.inject('open')
    return renderToStaticMarkup(createElement(component, {
      ...props, t: key => languages[locale][key],
      useDspDirectory: select => select(hooks.dspDirectory.getSnapshot()),
    }))
  }
}

function conversation(modelSelection, subagent = { address: { mode: 'continuable' } }) {
  return {
    useSession: select => select({ subagent }),
    useProjection(key, select) {
      assert.equal(key, 'modelSelection')
      return select(modelSelection)
    },
  }
}

test('child header links its accessible model button to complete last-request details', () => {
  const render = setup()
  const html = render(header, conversation(selection))
  assert.match(html, /aria-label="最近使用的模型 Display name"/)
  assert.match(html, /p\/auto\/model · 思考强度 high/)
  assert.match(html, /popoverTarget="([^"]+)".*id="\1" popover="auto"/is)
  assert.doesNotMatch(html, /pending|Wrong provider/)
  assert.equal(render(header, conversation(selection, null)), '')
  assert.equal(render(header, conversation({ ...selection, lastUsed: null })), '')
})

test('parent hover details follow the selected child across live and historical sessions', () => {
  const render = setup()
  const state = {
    byId: { child: { projectionValues: { modelSelection: selection } } },
    projectionsBySession: { parent: { values: { modelSelection: { lastUsed: { model: 'parent' } } } } },
  }
  const row = (itemId = 'child') => render(details, { itemId, useSessions: select => select(state) }, 'en')
  assert.match(row(), /Last model used .*Display name.*p\/auto\/model · Reasoning effort high/)
  assert.equal(row('external'), '')
  state.projectionsBySession.child = { values: { modelSelection: { lastUsed: null } } }
  assert.equal(row(), '')
  state.projectionsBySession.child.values.modelSelection.lastUsed = { provider: 'p', model: 'new' }
  assert.match(row(), /p\/new/)
  assert.doesNotMatch(row(), /Reasoning effort|Display name|parent/)
})

test('one-shot children retain the escaped model ID when the catalog is unavailable', () => {
  const render = setup(null)
  const html = render(header, conversation({ lastUsed: { provider: 'private', model: 'test/<unknown>' } },
    { address: { mode: 'one-shot' } }))
  assert.match(html, /private\/test\/&lt;unknown&gt;/)
  assert.doesNotMatch(html, /<unknown>|undefined/)
})
