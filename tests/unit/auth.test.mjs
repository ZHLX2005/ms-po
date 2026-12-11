// 鉴权：令牌自洽 + HTTP 闸门（401 / 登录换票 / 带票放行 / public 放行）。
//
// 这里不测「密码在启动参数里怎么来」——那是 serve 的参数解析，由 smoke 的 --help 对账覆盖。
// 这里钉的是安全边界本身：没有票进不去，票错了进不去，票对了才进得去。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// store 指到临时目录：登录测试会写 settings，不能碰用户的真实数据
process.env.MS_PO_STORE = join(mkdtempSync(join(tmpdir(), 'ms-po-auth-')), 'store.json');

const { authGuard } = await import('../../src/modules/platform/auth-guard.ts');
const { startServer } = await import('../../src/runtime/server.ts');

async function withServer(fn) {
  const server = await startServer({ port: 0, host: '127.0.0.1' });
  const { port } = server.address();
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((r) => server.close(r));
  }
}

const get = (url, headers = {}) => fetch(url, { headers });

test('令牌：签发后能验，改一位/过期/换密钥都验不过', () => {
  authGuard.configure('pw-1');
  const { token } = authGuard.issue();
  assert.equal(authGuard.verify(token), true);
  assert.equal(authGuard.verify(token.slice(0, -1) + (token.endsWith('A') ? 'B' : 'A')), false);
  assert.equal(authGuard.verify('ms1.99999999999999.deadbeef'), false);
  assert.equal(authGuard.verify(null), false);

  // 重启换密钥：旧票作废（configure 会重置 secret）
  authGuard.configure('pw-1');
  assert.equal(authGuard.verify(token), false);

  // 过期：ttl 设成负数，签出来就是过期的票
  authGuard.configure('pw-1', -1000);
  assert.equal(authGuard.verify(authGuard.issue().token), false);
});

test('HTTP：没配置密码时不拦任何接口', async () => {
  authGuard.configure(undefined);
  await withServer(async (base) => {
    const s = await get(`${base}/api/auth/state`).then((r) => r.json());
    assert.equal(s.data.required, false);
    const list = await get(`${base}/api/music-practice/scores`).then((r) => r.json());
    assert.equal(list.ok, true);
  });
});

test('HTTP：配了密码之后，没票 401、错密码 401、对密码换票后放行', async () => {
  authGuard.configure('right-pw');
  await withServer(async (base) => {
    const anon = await get(`${base}/api/music-practice/scores`);
    assert.equal(anon.status, 401);
    assert.equal((await anon.json()).code, 'UNAUTHORIZED');

    const state0 = await get(`${base}/api/auth/state`).then((r) => r.json());
    assert.deepEqual([state0.data.required, state0.data.authed], [true, false]);

    const bad = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'nope' }),
    });
    assert.equal(bad.status, 401);

    const ok = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'right-pw' }),
    });
    assert.equal(ok.status, 200);
    const { data } = await ok.json();
    assert.ok(data.token.length > 20);

    // 两种头都认
    for (const headers of [
      { authorization: `Bearer ${data.token}` },
      { 'x-ms-po-token': data.token },
    ]) {
      const res = await get(`${base}/api/music-practice/scores`, headers);
      assert.equal(res.status, 200, JSON.stringify(headers));
      assert.equal((await res.json()).ok, true);
    }

    // 带票问状态：authed=true（走 AsyncLocalStorage，不是把 token 塞进入参）
    const state1 = await get(`${base}/api/auth/state`, { 'x-ms-po-token': data.token })
      .then((r) => r.json());
    assert.equal(state1.data.authed, true);
  });
});
