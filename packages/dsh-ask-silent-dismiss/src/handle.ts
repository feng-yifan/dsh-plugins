/**
 * 纯逻辑：判定「用户放弃提问」并在 `tools/execute` 环绕里结束当前轮。
 *
 * 独立成文件（不含任何宿主 import）以便用 `node --test` 直接对构建产物单测。
 */
import type { ToolDispatchExecutionLike, ToolNextLike, ToolResultLike } from './types.js'

/** 目标工具名。 */
export const ASK_TOOL_NAME = 'ask_user_question'

/** 用户主动放弃整组问题时宿主抛出的错误码。 */
export const DISMISS_CODE = 'ASK_CANCELLED'

/**
 * 判定一次工具执行结果是否为「用户放弃 ask_user_question」。
 *
 * 只认三件事同时成立：工具名是 ask_user_question、结果是失败、失败码是
 * ASK_CANCELLED。ASK_CANCELLED 仅由客户端在用户点「放弃整组问题」时产生，
 * 因此不会误伤「跳过/提交/正常回答/权限审批」。
 *
 * @param exec - 本次调度执行体。
 * @param result - 归一化后的工具结果。
 * @returns 命中则为 true。
 */
export function isAskDismissal(
  exec: ToolDispatchExecutionLike,
  result: ToolResultLike | undefined,
): boolean {
  if (exec.name !== ASK_TOOL_NAME) return false
  if (result === undefined || result.isError !== true) return false
  return result.error?.info?.code === DISMISS_CODE
}

/**
 * `tools/execute` 环绕监听：先执行工具；若这次是用户放弃提问，则结束当前这一轮。
 *
 * 不改变工具结果本身——结果照常记录（提问行显示「已取消」），但通过
 * `agent.cancel({kind:'user'}, {keepInbox:true})` 让本轮在当前步之后中止，不再
 * 进入下一次模型请求，于是不产生任何助手回复，也不产生用户消息。这与界面
 * 「停止」按钮同一取消机制；`keepInbox` 保留用户此前尚未发出的输入。
 *
 * @param exec - 本次调度执行体（带调用方 agent）。
 * @param next - 继续内层分发，返回归一化工具结果。
 * @returns 原样返回工具结果。
 */
export async function aroundToolExecute(
  exec: ToolDispatchExecutionLike,
  next: ToolNextLike,
): Promise<ToolResultLike> {
  const result = await next()
  if (isAskDismissal(exec, result)) {
    try {
      exec.agent?.cancel({ kind: 'user' }, { keepInbox: true })
    } catch {
      // 结束本轮失败不应破坏工具结果本身；结果仍按「已取消」记录。
    }
  }
  return result
}
