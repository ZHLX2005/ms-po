// 移动端真实浏览器回归：与 browser-check.mjs 分开跑，避免单文件超过项目 15k 字符上限。
// 用法：CDP_PORT=9333 npm run test:browser（会依次跑桌面与移动两个脚本）。
const PORT = process.env.CDP_PORT || '9222';
const BASE = process.env.APP_URL || 'http://127.0.0.1:7654/';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

if (typeof WebSocket === 'undefined') {
  console.error('需要 Node 20+（全局 WebSocket）。');
  process.exit(1);
}

const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const page = targets.find((target) => target.type === 'page');
if (!page) throw new Error(`CDP ${PORT} 上没有可用的 page target`);
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});

let seq = 0;
let onLoad = null;
const pending = new Map();
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.method === 'Page.loadEventFired') onLoad?.();
  if (!message.id) return;
  const job = pending.get(message.id);
  if (!job) return;
  pending.delete(message.id);
  if (message.error) job.reject(new Error(`${message.error.code}: ${message.error.message}`));
  else job.resolve(message.result);
};

function send(method, params = {}) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}

async function waitFor(selector, timeout = 6000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`)) return;
    await sleep(100);
  }
  throw new Error(`等待元素超时: ${selector}`);
}

function markerFor(hash) {
  if (hash.includes('cookbook')) return '.doc-shell';
  if (hash === '/musicqna') return '.idx-grid';
  return '.q-view';
}

async function goto(hash) {
  const loaded = new Promise((resolve) => {
    onLoad = resolve;
  });
  await send('Page.navigate', { url: `${BASE}?m=${Date.now()}#${hash}` });
  await loaded;
  await waitFor(markerFor(hash));
  await sleep(120);
}

const failures = [];
function check(label, condition, detail) {
  if (condition) console.log(`✔ ${label}`);
  else {
    failures.push(label);
    console.error(`✘ ${label}${detail === undefined ? '' : ` — ${JSON.stringify(detail)}`}`);
  }
}

await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });

await goto('/musicqna');
const mobile = await evaluate(`(() => {
  const row1 = document.querySelector('.qc-row1')?.getBoundingClientRect();
  const h1 = document.querySelector('h1')?.getBoundingClientRect();
  return {
    overflow: document.documentElement.scrollWidth > innerWidth + 1,
    headHeight: Math.round(document.querySelector('.idx-head')?.getBoundingClientRect().height ?? -1),
    row1Height: Math.round(row1?.height ?? -1),
    columns: getComputedStyle(document.querySelector('.idx-grid')).gridTemplateColumns.split(' ').length,
    h1Visible: Boolean(h1 && h1.height > 0 && getComputedStyle(document.querySelector('h1')).display !== 'none'),
  };
})()`);
check('手机无横向溢出', mobile.overflow === false, mobile.overflow);
check('手机头部两行 ≤120px', mobile.headHeight <= 120, mobile.headHeight);
check('手机行内切换/介绍一行', mobile.row1Height <= 44, mobile.row1Height);
check('手机保留可见 h1', mobile.h1Visible, mobile);
check('手机卡片单列', mobile.columns === 1, mobile.columns);

await goto('/musicqna/cookbook?doc=key-signature-table');
const table = await evaluate(`(() => ({
  overflow: document.documentElement.scrollWidth > innerWidth + 1,
  wrap: Boolean(document.querySelector('.doc-tablewrap')),
}))()`);
check('手机宽表不撑破页面', table.overflow === false && table.wrap, table);

await send('Emulation.clearDeviceMetricsOverride');
ws.close();

if (failures.length) {
  console.error(`\n${failures.length} 项失败：${failures.join('、')}`);
  process.exit(1);
}
console.log('\n移动端浏览器回归全部通过。');