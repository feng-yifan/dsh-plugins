// dsh-ask-silent-dismiss 的行为测试。
//
// 运行：node --test test/ask-silent-dismiss.test.mjs
//
// 测的是构建产物（../lib/*.js），与 dsh-enter-plan-mode 的做法一致：测的就是
// 真正会上 npm 的那份代码，所以先 `npm run build`（pretest 已接好）。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ASK_TOOL_NAME, DISMISS_CODE, aroundToolExecute, isAskDismissal } from '../lib/handle.js'

const askSuccess = { isError: false, value: { answers: [] } }
const askCancel = {
  isError: true,
  error: {
    message: 'the user cancelled ask_user_question',
    info: { name: 'UserQuestionError', code: 'ASK_CANCELLED' },
  },
}
const askOtherError = {
  isError: true,
  error: { message: 'boom', info: { name: 'Error', code: 'SOMETHING_ELSE' } },
}

function makeExec(name, withAgent = true) {
  const calls = []
  return {
    name,
    calls,
    agent: withAgent
      ? { cancel: (cause, options) => { calls.push({ cause, options }) } }
      : undefined,
  }
}

// ---------------------------------------------------------------------------
// 常量契约
// ---------------------------------------------------------------------------
test('常量与宿主约定一致', () => {
  assert.equal(ASK_TOOL_NAME, 'ask_user_question')
  assert.equal(DISMISS_CODE, 'ASK_CANCELLED')
})

// ---------------------------------------------------------------------------
// isAskDismissal
// ---------------------------------------------------------------------------
test('命中：ask_user_question + ASK_CANCELLED 失败', () => {
  assert.equal(isAskDismissal(makeExec('ask_user_question'), askCancel), true)
})

test('不命中：其它工具名', () => {
  assert.equal(isAskDismissal(makeExec('bash'), askCancel), false)
})

test('不命中：成功结果', () => {
  assert.equal(isAskDismissal(makeExec('ask_user_question'), askSuccess), false)
})

test('不命中：其它错误码', () => {
  assert.equal(isAskDismissal(makeExec('ask_user_question'), askOtherError), false)
})

test('不命中：result 为 undefined', () => {
  assert.equal(isAskDismissal(makeExec('ask_user_question'), undefined), false)
})

// ---------------------------------------------------------------------------
// aroundToolExecute
// ---------------------------------------------------------------------------
test('放弃提问：cancel({kind:"user"},{keepInbox:true}) 并原样返回结果', async () => {
  const exec = makeExec('ask_user_question')
  const out = await aroundToolExecute(exec, async () => askCancel)
  assert.equal(out, askCancel)
  assert.equal(exec.calls.length, 1)
  assert.deepEqual(exec.calls[0], { cause: { kind: 'user' }, options: { keepInbox: true } })
})

test('正常回答 / 其它错误 / 其它工具：不 cancel、原样返回', async () => {
  const cases = [
    ['ask_user_question', askSuccess],
    ['ask_user_question', askOtherError],
    ['bash', askCancel],
  ]
  for (const [name, result] of cases) {
    const exec = makeExec(name)
    const out = await aroundToolExecute(exec, async () => result)
    assert.equal(out, result)
    assert.equal(exec.calls.length, 0, `${name} 不应触发 cancel`)
  }
})

test('无 agent 时安全降级：不抛错、原样返回', async () => {
  const exec = makeExec('ask_user_question', false)
  const out = await aroundToolExecute(exec, async () => askCancel)
  assert.equal(out, askCancel)
})

test('cancel 自身抛错不影响结果', async () => {
  const exec = {
    name: 'ask_user_question',
    agent: { cancel() { throw new Error('nope') } },
  }
  const out = await aroundToolExecute(exec, async () => askCancel)
  assert.equal(out, askCancel)
})
