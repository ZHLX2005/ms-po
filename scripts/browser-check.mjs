// 可选的真实浏览器回归：用 CDP 驱动一个已经开着的 Chrome，断言列表页 / 文档站 / 场景页的关键状态。
//
// 前置（不自动拉起浏览器，避免 CI / 本地互相踩端口）：
//   1. npx ms-po serve                       # 默认 http://127.0.0.1:7654
//   2. chrome --headless=new --remote-debugging-port=9333 --user-data-dir=<临时目录> about:blank
//   3. CDP_PORT=9333 npm run test:browser
//
// 需要 Node 20+（全局 WebSocket）；不放进 `npm test`，因为它依赖外部浏览器与服务。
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
// 断言中途抛错也把 CDP socket 关掉
process.on('exit', () => {
  try {
    ws.close();
  } catch {
    // 已经关闭
  }
});

let seq = 0;
let onLoad = null;
const pending = new Map();
const runtimeErrors = [];
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.method === 'Page.loadEventFired') onLoad?.();
  if (message.method === 'Runtime.exceptionThrown') {
    runtimeErrors.push(message.params?.exceptionDetails?.exception?.description || message.params?.exceptionDetails?.text || 'exception');
  }
  if (message.method === 'Log.entryAdded' && message.params?.entry?.level === 'error') {
    runtimeErrors.push(message.params.entry.text);
  }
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
  if (hash.includes('/scenario-')) {
    const slug = hash.split('/').pop().split('?')[0];
    return `.sc-view[data-scenario="${slug}"]`;
  }
  if (hash.includes('key-signature-atlas')) return '.ks-wrap';
  if (hash === '/musicqna') return '.idx-grid';
  return '.q-view';
}

async function goto(hash) {
  // 只改 hash 不会重载文档；带 cache-busting query 保证跑的是最新 bundle
  const loaded = new Promise((resolve) => {
    onLoad = resolve;
  });
  await send('Page.navigate', { url: `${BASE}?v=${Date.now()}#${hash}` });
  await loaded;
  await waitFor(markerFor(hash));
  await sleep(120);
}

const failures = [];
function check(label, condition, detail) {
  if (condition) {
    console.log(`✔ ${label}`);
  } else {
    failures.push(label);
    console.error(`✘ ${label}${detail === undefined ? '' : ` — ${JSON.stringify(detail)}`}`);
  }
}

await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

// 1. 列表页：两行头部、两道场景、10 道场景内单题、总数 42
await goto('/musicqna');
const index = await evaluate(`(() => {
  const row1 = document.querySelector('.qc-row1')?.getBoundingClientRect();
  const row2 = document.querySelector('.qc-row2')?.getBoundingClientRect();
  return {
    headHeight: Math.round(document.querySelector('.idx-head')?.getBoundingClientRect().height ?? -1),
    stacked: Boolean(row1 && row2 && row2.top >= row1.bottom - 1),
    scenarios: document.querySelectorAll('.sc-card').length,
    absorbed: document.querySelectorAll('.qc-absorbed-grid .idx-card').length,
    plain: document.querySelectorAll('.idx-body > .idx-grid > .idx-card').length,
    count: document.querySelector('.q-count')?.textContent ?? '',
    h1: document.querySelector('h1')?.textContent?.trim() ?? null,
    h1Count: document.querySelectorAll('h1').length,
    title: document.title,
  };
})()`);
check('列表页头部 ≤110px', index.headHeight <= 110, index.headHeight);
check('列表页头部两行', index.stacked, index);
check('列表页有唯一的 h1 与页面标题', index.h1Count === 1 && index.h1 === '知识问答' && index.title.includes('知识问答'), index);
const total = Number(/(\d+)\s*\/\s*(\d+)/.exec(index.count)?.[1] ?? -1);
check('至少两道场景宽卡', index.scenarios >= 2, index.scenarios);
check('至少 10 道场景内单题折叠', index.absorbed >= 10, index.absorbed);
check('场景 + 折叠 + 普通 = 总数', index.scenarios + index.absorbed + index.plain === total, { index, total });
// 过滤态仍保留场景宽卡与折叠组
await evaluate(`[...document.querySelectorAll('.q-tag')].find((el) => el.textContent === '调性')?.click()`);
await sleep(200);
const filtered = await evaluate(`(() => ({
  scenarios: document.querySelectorAll('.sc-card').length,
  absorbed: Boolean(document.querySelector('.qc-absorbed')),
}))()`);
check('过滤态仍有场景宽卡', filtered.scenarios > 0, filtered);
check('过滤态仍保留折叠组', filtered.absorbed, filtered);
const contrast = await evaluate(`(async () => {
  [...document.querySelectorAll('.q-tag')].find((el) => el.textContent === '对比')?.click();
  await new Promise((r) => setTimeout(r, 180));
  return {
    scenarios: document.querySelectorAll('.sc-card').length,
    absorbed: Boolean(document.querySelector('.qc-absorbed')),
    plain: document.querySelectorAll('.idx-body > .idx-grid > .idx-card').length,
  };
})()`);
check('对比过滤无场景卡时不显示已并入场景', contrast.scenarios > 0 || (!contrast.absorbed && contrast.plain > 0), contrast);
const basics = await evaluate(`(async () => {
  [...document.querySelectorAll('.q-tag')].find((el) => el.textContent === '基础')?.click();
  await new Promise((r) => setTimeout(r, 180));
  return {
    scenarios: document.querySelectorAll('.sc-card').length,
    absorbed: document.querySelectorAll('.qc-absorbed-grid .idx-card').length,
  };
})()`);
check('基础过滤保留场景卡与折叠组', basics.scenarios === 2 && basics.absorbed >= 5, basics);
await evaluate(`[...document.querySelectorAll('.q-tag')].find((el) => el.textContent === '全部')?.click()`);
await sleep(150);
const searchFiltered = await evaluate(`(async () => {
  const input = document.querySelector('.q-search');
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(input, '调号');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise((r) => setTimeout(r, 180));
  return {
    scenarios: document.querySelectorAll('.sc-card').length,
    absorbedOpen: document.querySelector('.qc-absorbed')?.open ?? false,
  };
})()`);
check('搜索态保留场景宽卡并展开折叠组', searchFiltered.scenarios > 0 && searchFiltered.absorbedOpen, searchFiltered);
const bodySearch = await evaluate(`(async () => {
  const input = document.querySelector('.q-search');
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(input, '三和弦');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise((r) => setTimeout(r, 180));
  return { scenarios: document.querySelectorAll('.sc-card').length };
})()`);
check('场景正文可被搜索命中', bodySearch.scenarios > 0, bodySearch);

// 2. 文档站：三栏、三级树、调号表 15 行 5 列、主音拼写、搜索
await goto('/musicqna/cookbook');
const docs = await evaluate(`(() => ({
  shell: Boolean(document.querySelector('.doc-shell')),
  depth2: document.querySelectorAll('.doc-tree.depth-2 .doc-link').length,
  links: [...document.querySelectorAll('.doc-side .doc-link')].findIndex((el) => el.textContent.includes('15 个调号全表')),
}))()`);
check('文档站三栏外壳', docs.shell);
check('目录有三级层级', docs.depth2 > 0, docs.depth2);
await evaluate(`[...document.querySelectorAll('.doc-side .doc-link')].find((el) => el.textContent.includes('15 个调号全表'))?.click()`);
await sleep(400);
const table = await evaluate(`(() => {
  const first = document.querySelector('.doc-body table tbody tr');
  return {
    rows: document.querySelectorAll('.doc-body table tbody tr').length,
    cells: first?.children.length ?? 0,
    tonic: first?.querySelector('td:nth-child(4) .cb-note')?.textContent ?? null,
    wrap: Boolean(document.querySelector('.doc-tablewrap')),
  };
})()`);
check('调号表 15 行', table.rows === 15, table.rows);
check('调号表 5 列', table.cells === 5, table.cells);
check('主音按调号拼写（C♭5）', table.tonic === 'C♭5', table.tonic);
check('宽表有独立横向滚动容器', table.wrap);
const noteClick = await evaluate(`(async () => {
  document.querySelector('.doc-body .cb-note')?.click();
  await new Promise((r) => setTimeout(r, 120));
  return document.querySelectorAll('.pk.is-on, .pk-mark').length;
})()`);
check('正文音名可点响钢琴', noteClick > 0, noteClick);
const search = await evaluate(`(async () => {
  const input = document.querySelector('.doc-search');
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(input, '调号');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise((r) => setTimeout(r, 180));
  return document.querySelectorAll('.doc-result').length;
})()`);
check('文档搜索有结果', search > 0, search);
const shortcut = await evaluate(`(async () => {
  document.querySelector('.doc-search')?.blur();
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }));
  await new Promise((r) => setTimeout(r, 60));
  return document.activeElement?.className ?? '';
})()`);
check('按 / 聚焦文档搜索', shortcut.includes('doc-search'), shortcut);
await goto('/musicqna/cookbook?doc=key-signature-basics');
const toc = await evaluate(`(async () => {
  const items = [...document.querySelectorAll('.doc-toc button')];
  const scroller = document.querySelector('.lab-work');
  if (items.length < 2 || !scroller) return { count: items.length, scrollTop: 0 };
  items[1].click();
  await new Promise((r) => setTimeout(r, 420));
  return { count: items.length, scrollTop: Math.round(scroller.scrollTop) };
})()`);
check('右侧本页目录可跳转', toc.count >= 2 && toc.scrollTop > 0, toc);

// 3. 调号场景：首屏 7 个批注、小测未打开不抢钢琴、打开后能作答、听音阶不中断
await goto('/musicqna/scenario-key-chain');
const keyChain = await evaluate(`(() => ({
  blocks: document.querySelectorAll('.sc-block').length,
  marks: document.querySelectorAll('.pk-mark').length,
  quizMounted: Boolean(document.querySelector('.keyquiz')),
  cta: document.querySelector('.sc-practice .q-btn')?.textContent ?? '',
}))()`);
check('调号场景 6 个区块', keyChain.blocks === 6, keyChain.blocks);
check('调号场景首屏 7 个钢琴批注', keyChain.marks === 7, keyChain.marks);
check('小测默认不挂载', keyChain.quizMounted === false && keyChain.cta.includes('开始练习'), keyChain);
const closedPress = await evaluate(`(async () => {
  document.querySelector('.pk-white')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2, isPrimary: true, pointerType: 'mouse', button: 0 }));
  document.querySelector('.pk-white')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 2, isPrimary: true, pointerType: 'mouse', button: 0 }));
  await new Promise((r) => setTimeout(r, 100));
  return Boolean(document.querySelector('.keyquiz-feedback'));
})()`);
check('小测未打开时钢琴不被劫持', closedPress === false);
const scale = await evaluate(`(async () => {
  document.querySelector('.ks-actions .q-btn.primary')?.click();
  const samples = [];
  for (const wait of [350, 300, 300, 300]) {
    await new Promise((r) => setTimeout(r, wait));
    samples.push(document.querySelectorAll('.ks-degree.on').length);
  }
  await new Promise((r) => setTimeout(r, 1100));
  return { samples, after: document.querySelectorAll('.ks-degree.on').length };
})()`);
check('听音阶播放中持续高亮', scale.samples.every((n) => n > 0), scale);
check('听音阶结束后高亮归零', scale.after === 0, scale.after);
const quiz = await evaluate(`(async () => {
  document.querySelector('.sc-practice .q-btn')?.click();
  await new Promise((r) => setTimeout(r, 220));
  document.querySelector('.pk-white')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 3, isPrimary: true, pointerType: 'mouse', button: 0 }));
  await new Promise((r) => setTimeout(r, 500));
  return document.querySelector('.keyquiz-feedback')?.className ?? '';
})()`);
check('小测打开后可作答', /keyquiz-feedback (ok|no)/.test(quiz), quiz);
const locked = await evaluate(`(async () => {
  const before = {
    marks: document.querySelectorAll('.pk-mark').length,
    feedback: document.querySelector('.keyquiz-feedback')?.className ?? '',
  };
  const disabled = (selector) => [...document.querySelectorAll(selector)].every((el) => el.disabled);
  document.querySelector('.ks-key')?.click();
  document.querySelector('.ks-actions .q-btn.primary')?.click();
  await new Promise((r) => setTimeout(r, 160));
  return {
    before,
    marks: document.querySelectorAll('.pk-mark').length,
    feedback: document.querySelector('.keyquiz-feedback')?.className ?? '',
    keysDisabled: disabled('.ks-key'),
    degreesDisabled: disabled('.ks-degree'),
    actionsDisabled: disabled('.ks-actions .q-btn'),
    staffRowsDisabled: disabled('.staff-map-row'),
    degreesActive: document.querySelectorAll('.ks-degree.on').length,
  };
})()`);
check(
  '小测打开时上方块全部锁定',
  locked.keysDisabled && locked.degreesDisabled && locked.actionsDisabled && locked.staffRowsDisabled && locked.degreesActive === 0,
  locked,
);
check('小测打开时调号条不抢钢琴', locked.marks === locked.before.marks && locked.feedback === locked.before.feedback, locked);
const quizClose = await evaluate(`(async () => {
  document.querySelector('.sc-practice-close')?.click();
  await new Promise((r) => setTimeout(r, 220));
  const key = document.querySelector('.pk-white');
  key?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 5, isPrimary: true, pointerType: 'mouse', button: 0 }));
  key?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 5, isPrimary: true, pointerType: 'mouse', button: 0 }));
  await new Promise((r) => setTimeout(r, 100));
  return {
    mounted: Boolean(document.querySelector('.keyquiz')),
    cta: document.querySelector('.sc-practice .q-btn')?.textContent?.trim() ?? null,
    marks: document.querySelectorAll('.pk-mark').length,
    labels: [...document.querySelectorAll('.pk-mark')].map((el) => el.textContent ?? ''),
  };
})()`);
check('小测收起后卸载并交回钢琴', !quizClose.mounted && quizClose.cta.includes('开始练习'), quizClose);
check('小测收起后恢复 7 个调号批注', quizClose.marks === 7 && quizClose.labels.includes('do'), quizClose);
// 调号场景 → 单题 → 返回：场景首屏批注应恢复为 7
await evaluate(`location.hash = '#/musicqna/key-signature-atlas'`);
await waitFor('.ks-wrap');
await sleep(150);
const keySingleMarks = await evaluate(`document.querySelectorAll('.pk-mark').length`);
await evaluate('history.back()');
await waitFor('.sc-view');
await sleep(150);
const keyBack = await evaluate(`(() => ({ hash: location.hash, marks: document.querySelectorAll('.pk-mark').length }))()`);
check('调号场景进单题后 7 个批注', keySingleMarks === 7, keySingleMarks);
check('返回调号场景后批注恢复 7', keyBack.hash.includes('scenario-key-chain') && keyBack.marks === 7, keyBack);

// 4. 和弦场景：roll/compare 数据引用、返回后批注不残留
await goto('/musicqna/scenario-chord-stack');
const chord = await evaluate(`(() => ({
  blocks: document.querySelectorAll('.sc-block').length,
  compares: document.querySelectorAll('.compare-card').length,
  rollNotes: document.querySelectorAll('.score-note').length,
  missing: document.querySelectorAll('.sc-missing').length,
  marks: document.querySelectorAll('.pk-mark').length,
}))()`);
check('和弦场景 6 个区块', chord.blocks === 6, chord.blocks);
check('roll/compare 通过 slug 引用现成单题', chord.compares === 4 && chord.rollNotes > 0, chord);
check('没有找不到的引用', chord.missing === 0, chord.missing);
check('和弦场景首屏无残留批注', chord.marks === 0, chord.marks);
await evaluate(`location.hash = '#/musicqna/c-major-triad'`);
await waitFor('.q-view');
await sleep(150);
const leftMarks = await evaluate(`document.querySelectorAll('.pk-mark').length`);
check('进入单题后有批注', leftMarks > 0, leftMarks);
await evaluate('history.back()');
await waitFor('.sc-view');
await sleep(150);
const backMarks = await evaluate(`document.querySelectorAll('.pk-mark').length`);
check('返回和弦场景后批注清空', backMarks === 0, backMarks);

// 5. 调号如何落到每个音：E♭ 大调 3 个降号 + B♮ 临时还原
await goto('/musicqna/key-signature-apply');
const apply = await evaluate(`(() => ({
  flats: [...document.querySelectorAll('.staff-keysig')].map((el) => el.textContent).join(''),
  steps: document.querySelectorAll('.q-step-dot').length,
  marks: document.querySelectorAll('.pk-mark').length,
}))()`);
check('调号作用题渲染 3 个降号与 7 个步骤', apply.flats === '♭♭♭' && apply.steps === 7, apply);
check('调号作用题首屏有钢琴批注', apply.marks > 0, apply.marks);

// 移动端检查在 scripts/browser-mobile.mjs（避免单文件超过 15k 字符）
check('页面无 JS 运行时异常', runtimeErrors.length === 0, runtimeErrors);
ws.close();

if (failures.length) {
  console.error(`\n${failures.length} 项失败：${failures.join('、')}`);
  process.exit(1);
}
console.log('\n浏览器回归全部通过。');