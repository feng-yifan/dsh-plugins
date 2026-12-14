// 上游 dsh-auth cookie 必须复用、不能每请求重签的回归测试。
//
// 根因（2026-12-14 实测）：DSH 把 dsh-auth cookie 的签名当浏览器登录 fingerprint。
// 网关每请求调 mintDshCookie() 重签（payload 的 issuedAt=now → 签名每次都变；payload 又
// 没有 nonce，DSH 便用 sha256(签名) 派生 nonce）→ 每个请求一个全新 fingerprint →
// 每次新登录/新 Peer → device-credentials 记录被灌爆 + credentials/record-updated 风暴；
// 并且 $events 事件流的 Peer 与 $events/result 的 Peer 不同，计划评审的答复被拒。
//
// 运行：node --test test/gateway-cookie.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Gateway } from '../lib/gateway.js'

const SECRET = Buffer.from('0123456789abcdef0123456789abcdef')
const AUTHORITY = '10.12.144.16:3080'

/** 复刻网关的取 cookie 路径：只设 secret，同一 authority 反复取。 */
function gatewayWithSecret() {
  const gateway = new Gateway({}, {})
  gateway.dshSecret = SECRET
  return gateway
}

test('同一 authority 的连续请求复用同一个 dsh-auth cookie（不每请求重签）', () => {
  const gateway = gatewayWithSecret()
  const first = gateway.dshAuthCookie(AUTHORITY)
  const second = gateway.dshAuthCookie(AUTHORITY)
  assert.ok(first !== null && first.startsWith('dsh-auth-'), '应返回 dsh-auth-* cookie')
  assert.equal(second, first, '同一 authority 的后续请求必须复用同一个 cookie 值')
})

test('临近过期（余量内）才换新', () => {
  const gateway = gatewayWithSecret()
  const originalNow = Date.now
  const t0 = 1_800_000_000_000
  try {
    Date.now = () => t0
    const first = gateway.dshAuthCookie(AUTHORITY)
    Date.now = () => t0 + 60 * 60 * 1000 - 5 * 60 * 1000 - 1
    assert.equal(gateway.dshAuthCookie(AUTHORITY), first, '未进入换新余量前仍复用旧 cookie')
    Date.now = () => t0 + 60 * 60 * 1000 - 5 * 60 * 1000 + 1
    const renewed = gateway.dshAuthCookie(AUTHORITY)
    assert.notEqual(renewed, first, '进入换新余量后应重签')
  } finally {
    Date.now = originalNow
  }
})

test('没有 dshSecret 时返回 null', () => {
  const gateway = new Gateway({}, {})
  assert.equal(gateway.dshAuthCookie(AUTHORITY), null)
})
