# DSH Subagent Presets · 子智能体预设

[![CI](https://github.com/jimmypury/dsh-subagent-presets/actions/workflows/ci.yml/badge.svg)](https://github.com/jimmypury/dsh-subagent-presets/actions/workflows/ci.yml)

在 DeepSeek Harness 的 Web 插件页，为常用任务保存子智能体的用途、角色指令、模型和思考强度。每条启用的预设提供一个 `preset_<id>` 工具。父智能体能看到用途说明，调用时只需提供具体任务。

**原有的 `subagent` 和 `subagent_fork` 保持可用。** 插件不拦截它们，也不自动分类任务。要保证某次委派使用特定配置，请在请求里点名工具。

[English guide](#english-guide) · [开发与发布](#开发与发布) · [许可证](#许可证)

## 安装

需要支持插件配置页的 DSH Web。开发基线为 `0.3.0-rc.4`，需有原生 `spawn` 服务。

```sh
dsh plugin --profile web add @jimmypury/dsh-subagent-presets
```

从早期无作用域版本迁移时，先备份预设并移除旧插件。两个包使用同一个设置 ID，请勿同时启用。

1. 也可在 DSH Web 打开 **插件 → 添加插件**，输入 `@jimmypury/dsh-subagent-presets`。从源码安装时，克隆此仓库，执行 `npm ci --ignore-scripts`，再选择仓库目录的绝对路径。
2. 打开 **插件 → 子智能体预设**，点击 **添加预设**。初始列表为空。
3. 填写 ID 和用途，按需设置其他字段，点击 **保存全部**。新配置会在 DSH 下一次读取可用工具时生效。若列表没有更新，可刷新页面或在新会话中查看。

## 示例：创建代码审查助手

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
- 本插件只管理自己创建的委派工具。停用或删除预设会影响后续委派，已启动的任务仍由 DSH 管理。禁用插件可撤下所有这些工具。

## English guide

Open **Plugins → Add plugin** in DSH Web and enter `@jimmypury/dsh-subagent-presets`. If migrating, back up your presets and remove the old unscoped plugin first. Both packages use the same settings ID. For a local installation clone this repo, run `npm ci --ignore-scripts`, then add the absolute directory. Open **Plugins → Subagent presets**, add a preset, and choose **Save all**.

For example, create `review`, describe when to use it, and ask the parent to “Call `preset_review` to review the current diff.” Each enabled row exposes a separate delegation tool. The parent chooses the tool. The built-in delegation tools stay available, with no automatic router. DSH handles the child lifecycle through `spawn`.

The role text prefixes the first task. The optional base Agent preset supplies system instructions and tools. Role instructions do not enforce permissions. Leave the provider and model empty to inherit the parent route and effort. With an explicit model, empty effort requests that model’s default. A token limit of zero inherits the parent limit.

Settings apply across the profile. Treat them as trusted configuration. Fixed routes are independent of the model allowlist for agent-selected routes. Review provider costs and access before enabling a preset. Keep secrets out of prompts. Editing or disabling a preset does not reconfigure an already running child.

## 开发与发布

```sh
npm ci --ignore-scripts
npm test
npm pack --dry-run
```

客户端使用 DSH 提供的 React、`plugins.bundle.config` 插槽和 `configForms`。宿主通过 `ctx.tools.include` 提供工具，并调用 `ctx.subagents.startActivation`。本仓库无需前端构建。自动测试覆盖配置和委派请求，采用模拟的 DSH 服务，不产生模型费用。手工验证时请在测试环境新增一条预设、刷新确认保存、调用一次，再停用并确认工具消失。

GitHub Actions 在分支推送和拉取请求时运行测试和打包检查。发布前将版本同步到 `package.json` 和锁文件，推送同名 `vX.Y.Z` 标签。`publish.yml` 检查版本、运行测试并发布带来源证明的公开 npm 包。首次发布可在仓库 Actions Secrets 中配置具有发布权限的 `NPM_TOKEN`。后续可在 npm 将 GitHub Actions 可信发布者设为 `jimmypury/dsh-subagent-presets` 的 `publish.yml`，然后移除令牌。

## 许可证

采用 [MITNC-1.0](LICENSE)，取自 [MITNC v1.0](https://github.com/the-shop/mitnc/tree/v1.0)。该源码可用许可明确排除 Anthropic 及条款定义的关联方，包含再分发条件。请阅读许可全文。

Source available under MITNC-1.0. The license explicitly excludes Anthropic and other defined parties. Read the [full terms](LICENSE) before redistribution.
