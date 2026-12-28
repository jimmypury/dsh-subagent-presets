window.__ModuleLoader__.load({
  id: '@jimmypury/dsh-subagent-presets',
  factory(require) {
    const { createElement: h, Fragment, useId, useState, useEffect, useSyncExternalStore } = require('react')
    const namespace = 'dsh-subagent-presets'
    const slot = 'plugins.bundle.config'
    const limit = 32
    const idPattern = /^[a-z][a-z0-9_]{0,31}$/
    const zh = {
      lastModel: '最近使用的模型',
      baseHint: '基础预设决定系统指令和工具组合。留空则跟随父智能体。',
      title: '子智能体预设', intro: '主智能体根据用途选择工具。每个启用的预设对应一个独立工具，使用你指定的模型和角色指令。',
      mode: '主智能体委派策略', off: '关闭引导', prefer: '优先使用预设（默认）', strict: '仅用预设独立委派',
      offHint: '仍可点名调用预设。插件不引导或限制工具选择。',
      preferHint: '普通和并行子代理任务默认按「何时使用」匹配，可并行复用同一预设。仅在明确指定原生 subagent 工具、无匹配预设或预设启动失败时回退。',
      strictHint: '有可用预设时，主智能体即使收到明确要求也无法直接调用 subagent。无匹配或启动失败时，由主智能体处理或说明限制。需要继承对话时仍可使用环境提供的 subagent_fork。',
      dormant: '当前没有启用的预设，委派策略暂不生效。', explain: '提示主智能体在任务描述中简述选择或回退原因',
      saveHint: '策略已更改，请在下方点击「保存全部」。',
      add: '＋ 添加预设', select: '选择预设', duplicate: '复制', remove: '删除', confirm: '确认删除', cancel: '取消', active: '已启用', inactive: '已停用', enable: '启用此预设',
      empty: '还没有预设。添加一个预设，说明哪些任务适合交给它。', unnamed: '未命名',
      id: '预设 ID', idHint: '以小写字母开头，只能包含小写字母、数字和下划线，最多 32 个字符。', idTaken: '这个 ID 已被使用，请换一个。',
      description: '何时使用（必填）', descExample: '例如，查找函数引用、梳理模块依赖或定位相关文件时使用。', descInvalid: '请填写 1 至 1,000 个字符的用途描述。',
      prompt: '角色指令', promptHint: '这些指令会放在子智能体首次收到的任务之前。主智能体只需传入具体任务。', promptExample: '例如，列出文件路径和行号，简要说明调用关系。', promptInvalid: '角色指令不能超过 16,000 个字符。',
      routing: '模型与执行设置', provider: '提供方', model: '模型', reasoningEffort: '思考强度', agentPreset: 'DSH Agent 预设', maxTokens: '最大输出 Token 数',
      routeHint: '不指定模型时，沿用父智能体的模型和思考强度。指定模型后，留空的思考强度使用该模型的默认档位。', effortError: '请先指定提供方和模型。', chooseModel: '选择模型', longId: 'ID 超出允许长度。',
      inherit: '跟随父智能体', automatic: '默认', manual: '手动输入', choose: '从列表选择', refresh: '刷新列表', partial: '部分选项未能加载，可手动输入 ID。',
      tokenHint: '填 0 继承父智能体的限制。', tokenError: '请填写 0 到 2147483647 之间的整数。', pair: '提供方与模型需同时填写，或同时留空。', spaces: '请去掉 ID 首尾的空格。',
      save: '保存全部', discard: '放弃更改', saving: '正在保存…', saved: '已保存', dirty: '有未保存的更改', failed: '保存失败，草稿已保留。请检查配置和连接后重试。', conflict: '配置已在别处更改。请先复制需要保留的内容，再放弃更改以载入新配置。',
      loading: '正在加载预设…', unavailable: '当前无法读取预设，请检查插件是否已启用。', readonly: '当前配置为只读。', fix: '查看待修正的预设', tooMany: '最多可保存 32 个预设。',
    }
    const en = {
      lastModel: 'Last model used',
      baseHint: 'The base preset provides system instructions and tools. Leave blank to inherit from the parent.',
      title: 'Subagent presets', intro: 'The parent chooses a tool based on its description. Each enabled preset provides a separate tool with your model and role instructions.',
      mode: 'Main agent delegation', off: 'No guidance', prefer: 'Prefer presets (default)', strict: 'Presets only for independent tasks',
      offHint: 'Presets remain callable. The plugin leaves tool selection to the agent.',
      preferHint: 'Match each task to “When to use”, including parallel tasks that share a preset. Use the native subagent tool only if explicitly required, no preset fits or a preset fails to start.',
      strictHint: 'With an available preset, direct subagent calls by the main agent are blocked even on request. If no preset fits or a launch fails, the agent handles the work or explains the limitation. It can still use subagent_fork for inherited context if available.',
      dormant: 'Delegation rules are inactive until a preset is enabled.', explain: 'Ask for a brief choice or fallback reason in the task description',
      saveHint: 'Delegation settings changed. Choose Save all below to apply them.',
      add: '+ Add preset', select: 'Select preset', duplicate: 'Duplicate', remove: 'Delete', confirm: 'Confirm deletion', cancel: 'Cancel', active: 'Enabled', inactive: 'Disabled', enable: 'Enable preset',
      empty: 'Add your first preset and describe which tasks it should handle.', unnamed: 'Untitled',
      id: 'Preset ID', idHint: 'Start with a lowercase letter. Use up to 32 lowercase letters, digits or underscores.', idTaken: 'This ID is already in use.',
      description: 'When to use (required)', descExample: 'For example, use for locating references, mapping dependencies or finding relevant files.', descInvalid: 'Enter a description of 1 to 1,000 characters.',
      prompt: 'Role instructions', promptHint: 'These instructions precede the first task sent to the subagent. The parent supplies the task itself.', promptExample: 'For example, report paths and line numbers and summarize call relationships.', promptInvalid: 'Limit role instructions to 16,000 characters.',
      routing: 'Model and execution', provider: 'Provider', model: 'Model', reasoningEffort: 'Reasoning effort', agentPreset: 'DSH agent preset', maxTokens: 'Max output tokens',
      routeHint: 'Leave the model blank to inherit the parent model and effort. For a selected model, blank effort uses its default level.', effortError: 'Choose a provider and model first.', chooseModel: 'Choose a model', longId: 'ID exceeds the length limit.',
      inherit: 'Inherit from parent', automatic: 'Default', manual: 'Enter manually', choose: 'Choose from list', refresh: 'Refresh lists', partial: 'Some options could not be loaded. You can still enter IDs manually.',
      tokenHint: 'Use 0 to inherit the parent limit.', tokenError: 'Enter a whole number from 0 to 2147483647.', pair: 'Set both provider and model, or leave both blank.', spaces: 'Remove leading and trailing spaces from IDs.',
      save: 'Save all', discard: 'Discard changes', saving: 'Saving…', saved: 'Saved', dirty: 'Unsaved changes', failed: 'Save failed. Your draft is intact. Check the settings and connection, then retry.', conflict: 'Settings changed elsewhere. Copy anything you want to keep, then discard your changes to load the latest settings.',
      loading: 'Loading presets…', unavailable: 'Presets unavailable. Check that the plugin is enabled.', readonly: 'These settings are read-only.', fix: 'Review invalid preset', tooMany: 'You can save up to 32 presets.',
    }

    const styles = `
      .dsp-editor{container-type:inline-size;display:grid;gap:14px;width:100%;min-width:0;color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.5;overflow-wrap:anywhere}
      .dsp-editor *{box-sizing:border-box;min-width:0}
      .dsp-editor h3,.dsp-editor h4,.dsp-editor p{margin:0}
      .dsp-editor h3{font-size:16px;font-weight:600}
      .dsp-editor h4{font-size:14px;font-weight:600}
      .dsp-editor .dsp-line{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
      .dsp-editor .dsp-grow{flex:1 1 160px}
      .dsp-editor .dsp-note{font-size:12px;color:var(--dsw-alias-label-secondary)}
      .dsp-editor .dsp-grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))}
      .dsp-editor .dsp-section{display:grid;gap:12px;padding-block:14px 0;border-top:1px solid var(--dsw-alias-border-l2)}
      .dsp-editor .dsp-section.dsp-line{display:flex;gap:8px}
      .dsp-editor label{display:grid;gap:5px;align-content:start}
      .dsp-editor input,.dsp-editor select,.dsp-editor textarea,.dsp-editor button{font:inherit;color:inherit;background:var(--dsw-alias-bg-layer-3);border:1px solid var(--dsw-alias-border-l4);border-radius:8px;padding:6px 10px;min-height:34px;max-width:100%}
      .dsp-editor input,.dsp-editor select,.dsp-editor textarea{width:100%;text-overflow:ellipsis}
      .dsp-editor textarea{resize:vertical;line-height:1.6;min-height:68px}
      .dsp-editor button,.dsp-editor select{cursor:pointer}
      .dsp-editor button:hover:enabled{background:var(--dsw-alias-interactive-bg-hover)}
      .dsp-editor :focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}
      .dsp-editor button.dsp-primary{background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-foreground);border-color:transparent}
      .dsp-editor button.dsp-primary:hover:enabled{background:var(--dsw-alias-button-primary-hover)}
      .dsp-editor button.dsp-link{font-size:12px;color:var(--dsw-alias-state-business-primary);padding:3px 6px;border:0;background:transparent;min-height:26px}
      .dsp-editor button.dsp-switch,.dsp-editor button.dsp-switch:hover:enabled{padding:2px;width:32px;min-height:18px;border:0;background:var(--dsw-alias-border-l4);border-radius:12px}
      .dsp-editor .dsp-switch:before{content:'';display:block;width:14px;height:14px;background:var(--dsw-alias-bg-layer-3);border-radius:50%}
      .dsp-editor button.dsp-switch[aria-checked=true],.dsp-editor button.dsp-switch[aria-checked=true]:hover:enabled{background:var(--dsw-alias-state-business-primary)}
      .dsp-editor .dsp-switch[aria-checked=true]:before{margin-left:auto}
      .dsp-editor :disabled{opacity:.6;cursor:default}
      .dsp-editor .dsp-error{color:var(--dsw-alias-state-error-primary)}
      .dsp-editor [aria-invalid=true]{border-color:var(--dsw-alias-state-error-primary)}
      .dsp-editor .dsp-empty{padding:20px 12px;border:1px dashed var(--dsw-alias-border-l4);border-radius:10px;text-align:center}
      @container (max-width:420px){.dsp-editor select.dsp-grow{flex-basis:100%}.dsp-editor .dsp-actions{gap:6px}.dsp-editor .dsp-actions button{padding-inline:8px}}
    `

    // Reuse the open session's shared model catalog for labels only. Never
    // infer a child's route from the parent, a preset or a pending selection.
    const noDirectory = { getSnapshot: () => null, subscribe: () => () => {} }
    function ModelLabel({ route, useDspDirectory, t, compact }) {
      const popoverId = useId()
      const name = useDspDirectory(directory => directory?.groups
        .find(group => group.id === route.provider)?.models
        .find(model => model.id === route.model)?.name?.trim() || route.model)
      const id = route.provider ? `${route.provider}/${route.model}` : route.model
      const detail = [id !== name && id, route.reasoningEffort && `${t('reasoningEffort')} ${route.reasoningEffort}`].filter(Boolean).join(' · ')
      const label = `${t('lastModel')} ${name}`
      const body = h('div', { style: { fontSize: 12, lineHeight: '17px', whiteSpace: 'normal', overflowWrap: 'anywhere', color: 'var(--dsw-alias-label-secondary)' } },
        t('lastModel'), ' ', h('strong', { style: { fontWeight: 500, color: 'var(--dsw-alias-label-primary)' } }, name),
        detail && h('div', null, detail))
      if (!compact) return body

      // A native popover escapes the header's overflow clip and handles Escape,
      // focus restoration and outside presses without a document listener.
      return h(Fragment, null,
        h('button', {
          type: 'button', popoverTarget: popoverId, 'aria-label': label, title: [label, detail].filter(Boolean).join('\n'),
          style: {
            display: 'block', minWidth: 0, maxWidth: 'min(180px, 26cqi)', boxSizing: 'border-box',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', cursor: 'pointer',
            fontSize: 12, lineHeight: '20px', padding: '1px 7px', borderRadius: 6,
            border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-2)',
            color: 'var(--dsw-alias-label-secondary)', outlineOffset: 2,
          },
        }, name),
        h('div', { id: popoverId, popover: 'auto', style: {
          positionArea: 'bottom', positionTryFallbacks: 'flip-inline, flip-block',
          boxSizing: 'border-box', maxWidth: 'min(320px, 90vw)', padding: '10px 12px', borderRadius: 10,
          background: 'var(--dsw-alias-bg-layer-2)', border: '1px solid var(--dsw-alias-border-l2)',
        } }, body))
    }

    function SubagentDetails({ itemId, useSessions, useDspDirectory, t }) {
      const route = useSessions(state => {
        const child = state.byId[itemId]
        const selection = state.projectionsBySession[itemId]?.values.modelSelection ?? child?.projectionValues?.modelSelection
        return selection?.lastUsed
      })
      return route?.model ? h(ModelLabel, { route, useDspDirectory, t }) : null
    }

    function SubagentHeader({ useSession, useProjection, useDspDirectory, t }) {
      const child = useSession(session => session.subagent != null)
      const route = useProjection('modelSelection', selection => selection?.lastUsed)
      return child && route?.model ? h(ModelLabel, { route, useDspDirectory, t, compact: true }) : null
    }

    function newRow(rows, source) {
      const stem = source && idPattern.test(source.id) ? source.id : 'agent'
      let id = stem
      for (let i = 2; rows.some(row => row.id === id); i++) {
        const suffix = '_' + i
        id = stem.slice(0, 32 - suffix.length) + suffix
      }
      return { enabled: true, description: '', prompt: '', provider: '', model: '', reasoningEffort: '', agentPreset: '', maxTokens: 0, ...source, id }
    }

    const lengths = { provider: 256, model: 512, reasoningEffort: 128, agentPreset: 256 }
    function validate(row, rows) {
      const issues = {}
      if (!idPattern.test(row.id)) issues.id = 'idHint'
      else if (rows.filter(other => other.id === row.id).length > 1) issues.id = 'idTaken'
      if (!row.description.trim() || row.description.length > 1000) issues.description = 'descInvalid'
      if (row.prompt.length > 16000) issues.prompt = 'promptInvalid'
      if (!Number.isInteger(row.maxTokens) || row.maxTokens < 0 || row.maxTokens > 2147483647) issues.maxTokens = 'tokenError'
      if (!!row.provider !== !!row.model) issues[row.provider ? 'model' : 'provider'] = 'pair'
      if (row.reasoningEffort && !row.model) issues.reasoningEffort = 'effortError'
      for (const key of Object.keys(lengths)) {
        if (row[key] !== row[key].trim()) issues[key] = 'spaces'
        if (row[key].length > lengths[key]) issues[key] = 'longId'
      }
      return issues
    }

    function useCatalog(remote) {
      const [version, reload] = useState(0)
      const [catalog, setCatalog] = useState({ groups: [], presets: [] })
      useEffect(() => {
        let live = true
        async function query(key, load, read) {
          let data
          try {
            const response = await load()
            if (response.ok) data = read(response.value)
          } catch { /* Remote namespaces are optional. Manual entry stays available. */ }
          if (live) setCatalog(previous => ({ ...previous, ...data, [key]: !data }))
        }
        query('noModels', () => remote.models.catalog(), value => ({ groups: value.groups, partial: !!value.failures?.length }))
        query('noPresets', () => remote.agentPresets.list(), value => ({ presets: value.presets.filter(p => !p.broken) }))
        return () => { live = false }
      }, [remote, version])
      return { ...catalog, refresh: () => reload(v => v + 1) }
    }

    function button(text, onClick, disabled, className, props) {
      return h('button', { type: 'button', onClick, disabled, className, ...props }, text)
    }

    function Fields({ row, issues, change, locked, t, catalog }) {
      const [manual, setManual] = useState(false)
      const group = catalog.groups.find(item => item.id === row.provider)
      const model = group?.models.find(item => item.id === row.model)
      function edit(key, value) {
        const patch = { [key]: value }
        if (key === 'provider' && row.provider && value !== row.provider && !manual) Object.assign(patch, { model: '', reasoningEffort: '' })
        if (key === 'model' && value !== row.model) patch.reasoningEffort = ''
        change(patch)
      }
      function field(key, options = {}) {
        const { choices, hint, placeholder, ...attrs } = options
        const props = {
          value: row[key],
          disabled: locked || (key === 'reasoningEffort' && !row.model && !row[key]) ||
            (key === 'model' && !manual && !row.provider && !row.model),
          'aria-invalid': !!issues[key], ...attrs,
          onChange: event => {
            const value = event.target.value
            edit(key, key === 'maxTokens' && value !== '' ? Number(value) : value)
          },
        }
        const control = !manual && choices?.length ? h('select', props,
          h('option', { value: '' }, placeholder),
          row[key] && !choices.some(item => item.id === row[key]) && h('option', { value: row[key] }, row[key]),
          choices.map(item => h('option', { key: item.id, value: item.id }, item.name && item.name !== item.id ? `${item.name} (${item.id})` : item.id)),
        ) : h(attrs.rows ? 'textarea' : 'input', { maxLength: lengths[key], ...props, placeholder })
        return h('label', null,
          h('span', { className: 'dsp-line' }, h('span', { className: 'dsp-grow' }, t(key)),
            attrs.rows && h('span', { className: 'dsp-note' }, `${row[key].length} / ${attrs.maxLength}`)),
          control,
          issues[key] ? h('span', { className: 'dsp-error' }, t(issues[key])) : hint && h('span', { className: 'dsp-note' }, t(hint)))
      }
      return h('div', { className: 'dsp-section' },
        h('div', { className: 'dsp-line' }, h('code', { className: 'dsp-grow' }, `preset_${row.id}`),
          button(null, () => change({ enabled: !row.enabled }), locked, 'dsp-switch', { role: 'switch', 'aria-checked': row.enabled, 'aria-label': t('enable') }),
          h('span', null, t(row.enabled ? 'active' : 'inactive'))),
        field('id', { maxLength: 32, hint: 'idHint', spellCheck: false }),
        field('description', { rows: 2, maxLength: 1000, placeholder: t('descExample'), required: true }),
        field('prompt', { rows: 5, maxLength: 16000, placeholder: t('promptExample'), hint: 'promptHint' }),
        h('div', { className: 'dsp-line dsp-section' }, h('h4', { className: 'dsp-grow' }, t('routing')),
          button(t(manual ? 'choose' : 'manual'), () => setManual(!manual), false, 'dsp-link'),
          button(t('refresh'), catalog.refresh, false, 'dsp-link')),
        h('p', { className: 'dsp-note' }, t('routeHint')),
        (catalog.partial || catalog.noModels || catalog.noPresets) && h('p', { className: 'dsp-note', role: 'status' }, t('partial')),
        h('div', { className: 'dsp-grid' },
          field('provider', { choices: catalog.groups, placeholder: t('inherit') }),
          field('model', { choices: group?.models, placeholder: t(row.provider ? 'chooseModel' : 'inherit') })),
        h('div', { className: 'dsp-grid' },
          field('reasoningEffort', { choices: model?.reasoning?.efforts, placeholder: t(row.model ? 'automatic' : 'inherit') }),
          field('agentPreset', { choices: catalog.presets, placeholder: t('inherit'), hint: 'baseHint' }),
          field('maxTokens', { type: 'number', min: 0, step: 1, max: 2147483647, hint: 'tokenHint' })))
    }

    function Editor({ form, remote, t }) {
      const snapshot = useSyncExternalStore(form.subscribe, form.getSnapshot)
      const catalog = useCatalog(remote)
      const [draft, setDraft] = useState(null)
      const [index, select] = useState(0)
      const [pendingRemoval, confirm] = useState(null)
      const [feedback, report] = useState('')
      if (snapshot.status !== 'ready' || !Array.isArray(snapshot.value?.presets)) {
        return h('p', { role: 'status' }, t(snapshot.status === 'loading' ? 'loading' : 'unavailable'))
      }
      const { presets: rows, delegationMode: mode = 'prefer', explainChoice = true } = draft?.value ?? snapshot.value
      const selected = Math.max(0, Math.min(index, rows.length - 1))
      const row = rows[selected]
      const removing = !!row && pendingRemoval?.id === row.id && pendingRemoval.revision === snapshot.revision
      const issues = rows.map(item => validate(item, rows))
      const invalid = issues.findIndex(errors => Object.keys(errors).length)
      const saving = feedback === 'saving'
      const locked = !snapshot.writable || saving
      const conflict = draft && !saving && draft.revision !== snapshot.revision
      const full = rows.length >= limit
      function pick(i) { select(i); confirm(null) }
      function change(patch, i = selected) {
        setDraft({ revision: draft?.revision ?? snapshot.revision, value: { ...(draft?.value ?? snapshot.value), ...patch } })
        pick(i)
        report('')
      }
      function update(next, i) { change({ presets: next }, i) }
      function append(source) { update([...rows, newRow(rows, source)], rows.length) }
      function discard() { setDraft(null); report(''); pick(0) }
      async function save() {
        report('saving')
        try {
          const changes = ['presets', 'delegationMode', 'explainChoice']
            .filter(key => draft.value[key] !== snapshot.value[key])
            .map(key => ({ op: 'set', path: [key], value: draft.value[key] }))
          const ok = !changes.length || await form.mutate(changes, draft.revision)
          if (ok) setDraft(null)
          report(ok ? 'saved' : 'failed')
        } catch { report('failed') }
      }
      const status = !snapshot.writable ? 'readonly' : conflict ? 'conflict' : feedback || (draft ? 'dirty' : '')
      return h('div', { className: 'dsp-editor' }, h('style', null, styles),
        h('div', null, h('div', { className: 'dsp-line' },
          h('h3', { className: 'dsp-grow' }, t('title'), ' ', h('span', { className: 'dsp-note' }, `${rows.length} / ${limit}`)),
          button(t('add'), () => append(), locked || full, row ? '' : 'dsp-primary')), h('p', { className: 'dsp-note' }, t('intro'))),
        h('div', { className: 'dsp-section' },
          h('label', null, t('mode'),
            h('select', { value: mode, disabled: locked, onChange: e => change({ delegationMode: e.target.value }) },
              ['prefer', 'strict', 'off'].map(key => h('option', { key, value: key }, t(key))))),
          h('p', { className: 'dsp-note', role: 'status' }, t(mode + 'Hint'),
            mode !== 'off' && !rows.some(item => item.enabled) && ' ' + t('dormant')),
          mode !== 'off' && h('label', { className: 'dsp-line' }, h('span', { className: 'dsp-grow' }, t('explain')),
            button(null, () => change({ explainChoice: !explainChoice }), locked, 'dsp-switch',
              { role: 'switch', 'aria-checked': explainChoice })),
          status === 'dirty' && (mode !== snapshot.value.delegationMode || explainChoice !== snapshot.value.explainChoice) &&
            h('p', { className: 'dsp-note' }, t('saveHint'))),
        full && h('p', { className: 'dsp-note' }, t('tooMany')),
        row ? h('div', { className: 'dsp-line dsp-actions' },
          h('select', { 'aria-label': t('select'), className: 'dsp-grow', value: selected, onChange: e => pick(Number(e.target.value)) },
            rows.map((r, i) => h('option', { key: i, value: i }, `${i + 1}. ${r.id || t('unnamed')} · ${r.model || t('inherit')}${r.enabled ? '' : ' · ' + t('inactive')}${Object.keys(issues[i]).length ? ' ⚠' : ''}`))),
          removing ? button(t('cancel'), () => confirm(null)) : button(t('duplicate'), () => append(row), locked || full),
          button(t(removing ? 'confirm' : 'remove'), () => removing ? update(rows.filter((_, i) => i !== selected)) : confirm({ id: row.id, revision: snapshot.revision }), locked, 'dsp-error'),
        ) : h('p', { className: 'dsp-empty dsp-note' }, t('empty')),
        row && h(Fields, { key: selected, row, issues: issues[selected], t, catalog, locked,
          change: patch => update(rows.map((r, i) => i === selected ? { ...r, ...patch } : r)) }),
        h('div', { className: 'dsp-section' },
          h('div', { className: 'dsp-line' },
            h('span', { role: 'status', className: `dsp-grow ${conflict || feedback === 'failed' ? 'dsp-error' : 'dsp-note'}` }, status && t(status)),
            invalid >= 0 && invalid !== selected && button(t('fix'), () => pick(invalid), false, 'dsp-link'),
            button(t('discard'), discard, !draft || saving),
            button(t('save'), save, locked || !draft || !!conflict || invalid >= 0 || rows.length > limit || removing, 'dsp-primary'))))
    }

    return {
      inject: ['slots', 'locale', 'remote', 'remote.models', 'remote.agentPresets', 'configForms'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(namespace, { zh, en }), 'Subagent preset translations')
        const form = ctx.configForms.get(namespace)
        const remote = ctx.remote
        const store = {
          subscribe: fn => form.subscribe(fn), getSnapshot: () => form.getSnapshot(),
          mutate: (ops, revision) => form.mutate(ops, revision),
        }
        ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, key: '@jimmypury/dsh-subagent-presets', locale: namespace },
          ({ t }) => h(Editor, { t, form: store, remote })))
        const inject = sessionId => ({ hooks: {
          dspDirectory: ctx.get('modelDirectories')?.directoryFor(sessionId).store ?? noDirectory,
        } })
        const details = 'conversation.session.panel.activity.item.details'
        const header = 'conversation.session.header.actions'
        ctx.slots.inject(details, () => ctx.slots.register({ name: details, key: 'subagents', locale: namespace, inject }, SubagentDetails))
        ctx.slots.inject(header, () => ctx.slots.register({ name: header, id: namespace, order: 10, locale: namespace, inject }, SubagentHeader))
      },
    }
  },
})
