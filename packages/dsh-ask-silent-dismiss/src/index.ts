/**
 * dsh-ask-silent-dismiss
 *
 * 目的：让 ask_user_question（legacy 阻塞式）的「放弃整组问题」变成
 * 「静默关闭并结束本轮」——点它之后不发送任何用户/助手消息，你随即可以在
 * 输入框写自己的话发送，作为新的一轮。
 *
 * 做法：注册一个 tools/execute 环绕监听（纯宿主插件，无 UI、无新工具）。
 * 当这次执行是 ask_user_question 且以 ASK_CANCELLED 失败（用户点放弃）时，
 * 调用 exec.agent.cancel({kind:'user'}, {keepInbox:true}) 结束当前轮。这与界面
 * 「停止」按钮同一取消机制：本轮中止、不再进入下一次模型请求，因此不会出现
 * 助手自动回复；工具调用行仍会显示「已取消」，这是「工具调用必须有结果」的
 * 必然痕迹，但不会新增任何用户消息或助手消息。
 *
 * 刻意选择：
 *  1. 不 import 任何 `@deepseek-ai/*` 运行时导出（外部插件解析不到会崩），
 *     类型用 src/types.ts 的结构化声明。
 *  2. 只按「工具名 + 错误码 ASK_CANCELLED」精确命中，不动「跳过/提交/正常回答」，
 *     也不碰权限审批（走独立的 approval/request 事件）。
 *  3. 结束本轮失败（cancel 抛错）时静默降级，不破坏工具结果。
 *  4. 只对 legacy 阻塞式 ask 生效；若将来切到 timed 模式（关闭即「收起、不发送、
 *     可重开」），本插件不干预。
 */
import { aroundToolExecute } from './handle.js'
import type { HostContextLike, PluginConfig } from './types.js'

export { ASK_TOOL_NAME, DISMISS_CODE, aroundToolExecute, isAskDismissal } from './handle.js'
export type { HostContextLike, PluginConfig } from './types.js'

export const name = 'dsh-ask-silent-dismiss'

/** tools 服务必须在 apply 阶段就绪——监听目标工具的执行瀑布。 */
export const inject = ['tools']

/**
 * 挂载插件：注册 tools/execute 环绕监听。
 * @param ctx 宿主 cordis 上下文。
 * @param config 插件配置（可关闭）。
 */
export function apply(ctx: HostContextLike, config: PluginConfig = {}): void {
  if (config.enabled === false) {
    ctx.logger?.info?.('[dsh-ask-silent-dismiss] disabled by config')
    return
  }
  // ctx.on 的注册随上下文卸载自动撤销。
  ctx.on('tools/execute', aroundToolExecute)
  ctx.logger?.info?.('[dsh-ask-silent-dismiss] mounted: ask_user_question dismiss ends the turn')
}
