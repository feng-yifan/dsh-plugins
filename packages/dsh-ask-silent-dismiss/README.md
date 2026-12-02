# dsh-ask-silent-dismiss

让 DSH 的 `ask_user_question`（legacy 阻塞式）提问框，点「放弃整组问题」时**静默关闭并结束当前这一轮**：不发送任何用户消息、也不产生任何助手回复；随后你在输入框写自己的话发送，作为新的一轮。

## 解决什么

- `ask_user_question` 的提问框有「取消（放弃整组问题）」和「提交」两个动作。
- 在 legacy 阻塞式下，点「放弃」会让工具以 `ASK_CANCELLED` 失败并回到模型，模型往往会接着说一句——这就是「点了取消却又发出一条消息」。
- 本插件把「放弃」的含义改成「结束本轮」：提问被关闭、本轮中止，你直接说你想说的。

## 行为

- 只命中三件事同时成立：工具名是 `ask_user_question`、结果是失败、失败码是 `ASK_CANCELLED`。
- 命中时调用 `agent.cancel({ kind: 'user' }, { keepInbox: true })` 结束当前轮（与界面「停止」按钮同一取消机制）。
- `keepInbox: true` 保留你此前尚未发送的输入，不会被丢弃。
- 「跳过」「提交」、正常回答、以及权限审批（走独立的 `approval/request`）都不受影响。
- `ASK_CANCELLED` 只由用户在客户端点「放弃整组问题」产生，因此不会误伤其它路径。

## 不可避免的痕迹

工具调用必须有结果，所以点「放弃」后：

- 会话里的 `ask_user_question` 工具行会显示「已取消」；
- 本轮可能出现「已停止」的轮次标记。

这两者都不是「消息气泡」，也不会产生助手自动回复或用户消息。

## 边界

- 只对 **legacy 阻塞式** `ask_user_question` 生效。
- 若你把 `tool-ask-user` 配成 `mode: timed`（此时关闭语义本就是「收起面板、不发送、可从工具调用重开」），本插件不干预——那种形态本来就不发消息。
- 同一工具的 plan-review 卡片点关闭也会结束本轮（同一路径，语义一致）；这是刻意选择。

## 实现

- 纯宿主插件：不注册工具、不注入 UI。
- 注册一个 `tools/execute` 环绕监听：`next()` 拿到归一化工具结果后，若命中「放弃提问」，调用 `agent.cancel` 结束本轮，然后原样返回结果。
- 不 `import` 任何 `@deepseek-ai/*` 运行时导出（外部插件在 profile 里解析不到会崩），类型用 `src/types.ts` 的结构化声明。

## 构建与测试

```bash
pnpm --filter dsh-ask-silent-dismiss run build
pnpm --filter dsh-ask-silent-dismiss run verify
pnpm --filter dsh-ask-silent-dismiss run test
```

## 手动验证（本包默认不安装）

1. 在你常用的 profile 里临时安装：`plugin_manager` 的 `install_bundle`，`target` 指向本包目录。
2. 新开一个会话，触发一次 `ask_user_question`。
3. 点「放弃整组问题」，预期：本轮以「已停止」结束、提问行显示「已取消」，且**没有**新的用户消息或助手回复。
4. 随后在输入框发一句话，应作为一个新的正常轮次执行。
5. 验证完可卸载本插件还原。

## 配置

Cordis 行的 `config` 支持：

```yaml
- id: ask-silent-dismiss
  name: dsh-ask-silent-dismiss
  config:
    enabled: true   # 设为 false 可关闭本插件（默认 true）
```
