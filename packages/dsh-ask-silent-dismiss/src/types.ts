/**
 * dsh-ask-silent-dismiss · 宿主侧结构化类型
 *
 * 与 dsh-enter-plan-mode / dsh-ask-highlight 一致：本文件刻意不 `import` 任何
 * `@deepseek-ai/*` 运行时导出。外部插件装进 profile 后无法可靠解析这些包，
 * 真正 import 会在加载时直接崩；这里只用结构化类型描述宿主提供的切片，
 * 编辑期有类型提示，运行时不产生任何依赖边。
 */

/** 宿主 logger 中本插件用到的切片。 */
export interface LoggerLike {
  debug?(...args: unknown[]): void
  info?(...args: unknown[]): void
  warn?(...args: unknown[]): void
  error?(...args: unknown[]): void
}

/** 结构化错误信息（HarnessError 归一后的 `{ name, code }`）。 */
export interface ToolErrorInfoLike {
  name: string
  code: string
}

/** 工具失败体（`ToolExecutionResult` 失败支的 `error`）。 */
export interface ToolFailureLike {
  message: string
  info?: ToolErrorInfoLike
}

/** `tools/execute` 环绕拿到的归一化工具结果。 */
export interface ToolResultLike {
  isError: boolean
  error?: ToolFailureLike
  [key: string]: unknown
}

/** `Agent.cancel` 的取消原因；本插件只使用「用户取消」。 */
export interface UserCancelCauseLike {
  kind: 'user'
}

/** `Agent.cancel` 选项；`keepInbox` 保留尚未发送的输入。 */
export interface CancelOptionsLike {
  keepInbox?: boolean
}

/** `Agent` 中本插件用到的切片。 */
export interface AgentLike {
  cancel(cause: UserCancelCauseLike, options?: CancelOptionsLike): void
}

/** `tools/execute` 环绕接收的调度执行体（本插件只读 `name` / `agent`）。 */
export interface ToolDispatchExecutionLike {
  readonly name: string
  readonly agent?: AgentLike
  [key: string]: unknown
}

/** 瀑布 `next()` 的签名：返回归一化工具结果。 */
export type ToolNextLike = () => Promise<ToolResultLike>

/** cordis Context 中本插件用到的切片。 */
export interface HostContextLike {
  on(event: string, listener: (...args: any[]) => unknown): unknown
  effect?(callback: () => void | (() => void), label?: string): unknown
  logger?: LoggerLike
}

/** 插件配置（Cordis 行的 `config`）。 */
export interface PluginConfig {
  /** 总开关，默认 true。设 false 时不注册任何监听。 */
  enabled?: boolean
}
