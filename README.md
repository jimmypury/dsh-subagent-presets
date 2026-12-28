# DSH Subagent Presets · 子智能体预设

[![CI](https://github.com/jimmypury/dsh-subagent-presets/actions/workflows/ci.yml/badge.svg)](https://github.com/jimmypury/dsh-subagent-presets/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/@jimmypury/dsh-subagent-presets?logo=npm)](https://www.npmjs.com/package/@jimmypury/dsh-subagent-presets)

在 DeepSeek Harness 的 Web 插件页，为常用任务保存子智能体的用途、角色指令、模型和思考强度。每条启用的预设提供一个 `preset_<id>` 工具。父智能体能看到用途说明，调用时只需提供具体任务。

默认情况下，主智能体会收到优先使用匹配预设的指引。它根据「何时使用」判断任务适合哪个角色，插件将这个角色的模型和思考强度应用到子智能体。也可以在请求中点名 `preset_<id>`。

[English guide](#english-guide) · [开发与发布](#开发与发布) · [许可证](#许可证)

## 安装

需要支持插件配置页的 DSH Web。开发基线为 `0.3.0-rc.4`，需有原生 `spawn` 服务。

从早期无作用域版本迁移时，先备份预设并移除旧插件。两个包使用同一个设置 ID，请勿同时启用。

在 DSH Web 打开 **插件 → 添加插件**，输入 npm 包名 [`@jimmypury/dsh-subagent-presets`](https://www.npmjs.com/package/@jimmypury/dsh-subagent-presets)。也可以通过命令行安装同一个包。

```sh
dsh plugin --profile web add @jimmypury/dsh-subagent-presets
```

如需从源码安装，克隆此仓库并执行 `npm ci --ignore-scripts`，然后在 **添加插件** 中输入仓库目录的绝对路径。

安装后打开 **插件 → 子智能体预设**，点击 **添加预设**。填写 ID 和用途，按需设置其他字段，点击 **保存全部**。新配置会在 DSH 下一次读取可用工具时生效。若列表没有更新，可刷新页面或在新会话中查看。

## 查看子智能体使用的模型

在主会话的 **会话面板 → 子智能体** 中，将鼠标悬停在任务上，查看最近使用的模型、提供方、完整模型 ID 和已记录的思考强度。点击任务打开子会话后，点按标题旁的模型名也能查看详情。

预设和原生委派都按子会话的最近一次请求显示。切换模型后，下一次请求发出时才会更新。目录中找不到名称时显示模型 ID。没有请求记录的任务不显示模型。

## 选择委派策略

打开 **插件 → 子智能体预设 → 主智能体委派策略**，选好后点击 **保存全部**。设置对整个配置环境生效。已有配置无需重填，升级后默认使用「优先使用预设」。

| 模式 | 主智能体如何委派独立任务 |
| --- | --- |
| 优先使用预设 `prefer` | 每个独立任务默认按用途匹配预设，并遵循用户指定的角色、工具或模型。仅在明确要求原生 `subagent` 工具、没有满足任务和用户要求的预设或匹配的预设启动失败时回退。工具由主智能体选择，插件不会强制改写原生调用。 |
| 仅用预设独立委派 `strict` | 有可用预设时，插件会拦截主智能体直接调用 `subagent`，即使用户明确要求。无匹配或预设启动失败时，主智能体应自行处理或说明限制。 |
| 关闭引导 `off` | 保留预设工具，撤下选择指引和调用限制，恢复旧版行为。 |

在 `prefer` 模式下，「检查 subagent 是否可用，再并行启动三个独立的 subagent」仍应先匹配预设。假设 `preset_explorer` 适合只读探索本地项目，主智能体可以在同一轮调用它三次，分别用 `agent-a`、`agent-b`、`agent-c` 分析目录、依赖和测试。要专门测试原生入口，可以说「请直接调用原生 `subagent` 工具，跳过预设」。回退时，主智能体应逐项评估模型和思考强度，只使用当前工具支持的选模参数。

需要继承对话时仍可使用环境提供的 `subagent_fork`。插件只对主智能体直接可见的工具生效。停用、ID 冲突、路由字段不完整或在当前作用域被隐藏的预设不参与引导。没有符合条件的预设时，严格模式也不会拦截。模型服务能否实际启动仍由 DSH 和提供方决定。

默认开启的 `explainChoice` 提示主智能体把简短的选用或回退原因写入任务描述，方便在会话里查看。可单独关闭。插件不另存日志，也不把角色指令、模型 ID 或思考强度复制到系统指引中。

## 创建代码审查助手

| 字段 | 示例 |
| --- | --- |
| 预设 ID | `review` |
| 何时使用 | 合并前检查补丁中的逻辑错误、兼容性风险和缺失的测试。 |
| 角色指令 | 先读变更和相关测试。按严重程度列出问题，每条给出路径、行号和复现条件。只做审查。 |
| DSH Agent 预设 | 留空，继承父智能体的基础预设 |
| 提供方 / 模型 | 从当前环境的列表中选择支持代码审查的模型 |
| 思考强度 | 选择模型支持的档位，例如 `high` |
| 最大输出 Token 数 | `0`，沿用父智能体的输出限制 |

保存后可以在对话中说「请调用 `preset_review` 审查这次改动，重点看异常处理」。DSH 负责启动子智能体、限制深度与并发、传递结果和管理后续对话。

### 配置规则

- 预设按 DSH 配置环境共享。支持新增、复制、停用、重新启用和删除。一次保存整份列表，最多 32 条。多个浏览器同时编辑时，版本冲突会阻止覆盖。放弃草稿前请复制想保留的更改。
- ID 以小写字母开头，最多 32 位，可用小写字母、数字和下划线。用途最多 1,000 个字符，角色指令最多 16,000 个字符。避免与其他插件的工具重名。
- 角色指令放在子智能体首次任务的开头。基础 Agent 预设提供系统指令和工具组合。角色文字无法强制只读或限制权限，请通过 DSH 的权限设置控制访问。不要在这些字段里放密钥。
- 提供方和模型一起留空时继承父智能体当前模型与强度。指定模型且未选强度时使用模型默认档位。手动输入的 ID 在实际调用时由 DSH 和提供方解析，不可用的配置可能导致委派失败。
- 预设采用用户固定配置。模型无法通过调用参数改写这些字段。DSH 给通用 `subagent` 自主选模设置的白名单并不约束这些固定模型。请只给受信任的用户开放配置权限，留意对应提供方的数据访问和费用。
- 停用或删除预设会影响后续委派，已启动的任务仍由 DSH 管理。禁用插件可撤下预设工具、选择指引和调用限制。严格模式只限制原生 `subagent` 入口，权限控制仍由 DSH 负责。

## English guide

If migrating from the old unscoped plugin, back up your presets and remove it first. Both packages use the same settings ID.

Open **Plugins → Add plugin** in DSH Web and enter the npm package name [`@jimmypury/dsh-subagent-presets`](https://www.npmjs.com/package/@jimmypury/dsh-subagent-presets). To install from source, clone this repo, run `npm ci --ignore-scripts`, then add the absolute directory.

Open **Plugins → Subagent presets**, add a preset, and choose **Save all**.

Hover over a task under **Session panel → Subagents** to see the last model used, its provider, full ID and any recorded reasoning effort. You can also open the child conversation and tap the model name beside its title for details. Both preset and built-in delegations use the last recorded request. A pending model change takes effect on the next request. Missing catalog names fall back to model IDs. No label appears without a recorded model.

For example, create `review`, describe when to use it, and ask the parent to “Call `preset_review` to review the current diff.” Each enabled row exposes a separate delegation tool. DSH handles the child lifecycle through `spawn`.

Under **Main agent delegation**, choose a mode and select **Save all**. Existing configurations default to `prefer`.

- `prefer` guides the main agent to match each independent task by description. “Check availability and start three subagents in parallel” can use the same preset three times with distinct names. The agent should call the native `subagent` tool only if the user specifically requires that tool, no preset meets the task and user constraints, or a preset fails to start. Each fallback calls for a model and effort assessment within the tool’s supported options. The agent makes the choice.
- `strict` blocks direct `subagent` calls by the main agent, even on request, while it can see at least one eligible preset. If none fits or a launch fails, the agent should handle the work or explain the limitation.
- `off` keeps the tools and disables both guidance and enforcement.

The policy skips disabled, duplicate, incomplete and hidden routes. With no eligible preset the plugin imposes no restrictions. The policy leaves `subagent_fork` available for inherited context where supported. It does not enforce permissions or check provider availability. By default `explainChoice` asks the agent to include a brief reason in the task description. The plugin keeps no separate log.

The role text prefixes the first task. The optional base Agent preset supplies system instructions and tools. Role instructions do not enforce permissions. Leave the provider and model empty to inherit the parent route and effort. With an explicit model, empty effort requests that model’s default. A token limit of zero inherits the parent limit.

Settings apply across the profile. Treat them as trusted configuration. Fixed routes are independent of the model allowlist for agent-selected routes. Review provider costs and access before enabling a preset. Keep secrets out of prompts. Editing or disabling a preset does not reconfigure an already running child.

## 开发与发布

```sh
npm ci --ignore-scripts
npm test
npm pack --dry-run
```

客户端使用 DSH 提供的 React、`plugins.bundle.config` 插槽和 `configForms`。宿主通过 `ctx.tools.include` 提供工具，调用 `ctx.subagents.startActivation`。`ctx.systemPrompt.section` 按每一步可见工具生成指引，`ctx.tools.guard` 负责严格模式。无需前端构建。

单元测试使用模拟服务。设置 `DSH_INSTALL_DIR` 指向本机 DSH CLI 包目录时，`npm test` 还会在隔离的 Cordis 环境运行集成测试，验证提示词装配、热更新、拦截与卸载。测试不会调用真实模型或写入用户配置。手工验证时可在测试环境保存预设并刷新，依次检查默认选择、严格模式拦截、停用最后一个预设后恢复原生调用。

GitHub Actions 在分支推送和拉取请求时运行测试和打包检查。发布前将版本同步到 `package.json` 和锁文件，推送对应的 `vX.Y.Z` 标签。`publish.yml` 校验标签、运行测试并通过 [npm 可信发布](https://docs.npmjs.com/trusted-publishers/)（OIDC）发布带来源证明的公开包，无需在仓库中保存 npm 令牌。

npm 端的可信发布者应绑定 GitHub 仓库 `jimmypury/dsh-subagent-presets` 和工作流文件 `publish.yml`，允许直接执行 `npm publish`，Environment 留空。更改仓库名、工作流文件名或部署环境时，请同步更新 npm 端的信任关系。

## 许可证

采用 [MITNC-1.0](LICENSE)，取自 [MITNC v1.0](https://github.com/the-shop/mitnc/tree/v1.0)。该源码可用许可明确排除 Anthropic 及条款定义的关联方，包含再分发条件。请阅读许可全文。

Source available under MITNC-1.0. The license explicitly excludes Anthropic and other defined parties. Read the [full terms](LICENSE) before redistribution.
