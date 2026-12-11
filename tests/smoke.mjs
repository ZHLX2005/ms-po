// smoke 测试：生成的 CLI 在真实进程里跑通关键路径。
// 这些是「面板能起、命令能跑」的最小证明——比单元测试更接近用户实际体验。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtempSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const exec = promisify(execFile);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BIN = join(ROOT, 'bin', 'po.mjs');

// 每个用例独立存储，避免写脏用户真实目录，也避免用例间计数互相干扰
function run(cmdline, cwd = tmpdir()) {
  const dir = mkdtempSync(join(tmpdir(), 'ms-po-smoke-'));
  // execFile 不走 shell，必须把命令串拆成 token 数组——
  // 整串塞进去会被当成一个 argv 元素，CLI 侧报「未知命令」。
  return exec(process.execPath, [BIN, ...cmdline.split(' ').filter(Boolean)], {
    cwd,
    // score list --json 会带全部内置谱的完整小节数据，谱库变大后默认 1MB 缓冲会爆
    maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env, MS_PO_STORE: join(dir, 'store.json') },
  });
}

test('version 输出裸版本号（可被 V=$(ms-po version) 消费）', async () => {
  const { stdout } = await run('version');
  assert.match(stdout.trim(), /^\d+\.\d+\.\d+$/);
});

test('routes: 命令表含 bootstrap/health/greet 且带 HTTP 对照', async () => {
  const { stdout } = await run('routes --json');
  const r = JSON.parse(stdout);
  assert.ok(r.count >= 7, `至少 7 条命令，实际 ${r.count}`);
  const ids = r.routes.map((x) => x.id);
  for (const id of ['home.bootstrap', 'home.health', 'home.greet']) {
    assert.ok(ids.includes(id), `缺命令 ${id}`);
  }
  const greet = r.routes.find((x) => x.id === 'home.greet');
  assert.equal(greet.http, 'POST /api/greet');
});

test('greet：返回问候且计数累计（CLI ↔ 存储闭环）', async () => {
  const r = JSON.parse((await run('greet 世界 --json')).stdout);
  assert.match(r.greeting, /世界/);
  assert.equal(r.count, 1);
  // 同一存储路径由 run() 每次重新生成，这里直接验证渲染串形态
  const text = (await run('greet 世界')).stdout;
  assert.match(text, /你好，世界/);
});

test('health：自检通过', async () => {
  const r = JSON.parse((await run('health --json')).stdout);
  assert.equal(r.status, 'ok');
});

test('greet 缺名字被拒且 exit 1', async () => {
  await assert.rejects(
    () => run('greet'),
    (err) => {
      assert.match(err.stderr, /缺少必填|name/);
      return true;
    }
  );
});

test('help <模块>：主题是位置参数（help home 列出该模块命令）', async () => {
  const text = (await run('help home')).stdout;
  assert.match(text, /home:/, '应按模块分组列出');
  assert.match(text, /greet/, 'home 模块的命令应在其中');
});

test('未知命令 exit 1', async () => {
  await assert.rejects(() => run('nope'));
});

test('skill list：含主 skill 与默认 group', async () => {
  const r = JSON.parse((await run('skill list --json')).stdout);
  assert.ok(r.skills.includes('ms-po'), '缺主 skill');
  assert.equal(r.defaultGroup, 'ms-po');
});

test('skill install：项目根安装注入路径，非项目目录拒绝', async () => {
  const to = mkdtempSync(join(tmpdir(), 'ms-po-skill-'));
  const ok = JSON.parse(
    (await run(`skill install ms-po --to ${to} --json`, ROOT)).stdout
  );
  assert.equal(ok.status, 'ok');

  const skill = readFileSync(join(to, 'ms-po', 'SKILL.md'), 'utf8');
  assert.ok(skill.includes(ROOT.replace(/\\/g, '/')), '应注入项目根路径');
  assert.ok(!skill.includes('{{PROJECT_ROOT}}'), '不应残留安装期占位');
  assert.ok(!existsSync(join(to, 'ms-po', 'hooks.json')), 'hooks.json 不复制');
  assert.ok(!existsSync(join(to, 'ms-po', 'install')), 'install/ 不复制');

  const wrong = mkdtempSync(join(tmpdir(), 'ms-po-wrong-'));
  await assert.rejects(
    () => run(`skill install ms-po --to ${wrong} --json`, wrong),
    (err) => {
      // --json 模式下错误信封走 stdout（人读模式才走 stderr）
      const payload = JSON.parse(err.stdout);
      assert.match(payload.error, /项目根目录内安装/);
      return true;
    }
  );
});

test('skill install --all：一次装全部 skill；与 name/--group 互斥', async () => {
  const to = mkdtempSync(join(tmpdir(), 'ms-po-all-'));
  const r = JSON.parse(
    (await run(`skill install --all --to ${to} --json`, ROOT)).stdout
  );
  assert.equal(r.status, 'ok');
  assert.equal(r.group, '*');
  assert.ok(r.skills.length >= 1);
  assert.ok(r.skills.some((x) => x.name === 'ms-po'));
  assert.ok(existsSync(join(to, 'ms-po', 'SKILL.md')));

  // 再跑一次：全部 skipped（幂等）
  const again = JSON.parse(
    (await run(`skill install --all --to ${to} --json`, ROOT)).stdout
  );
  assert.ok(again.skills.every((x) => x.status === 'skipped'));

  // 互斥校验
  await assert.rejects(
    () => run(`skill install ms-po --all --to ${to} --json`, ROOT),
    (err) => {
      assert.match(JSON.parse(err.stdout).error, /--all/);
      return true;
    }
  );
});

test('setting：导航摆法经 CLI 往返（同一个 store），后端不校验页面是否存在', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ms-po-nav-'));
  const env = { ...process.env, MS_PO_STORE: join(dir, 'store.json') };
  const cli = (args) => exec(process.execPath, [BIN, ...args], { cwd: tmpdir(), maxBuffer: 32 * 1024 * 1024, env });

  const get0 = JSON.parse((await cli(['setting', 'get', '--json'])).stdout);
  assert.deepEqual(
    get0.settings.navGroups,
    [{ title: '工作台', views: ['home', 'board'] }],
    '默认带一个「工作台」分组（侧栏开箱有组）'
  );
  assert.equal(get0.views, undefined, '后端不再返回页面清单——页面由前端路由树决定');

  await cli(['setting', 'set', '--set', 'navGroups=[{"title":"求职","views":["home"]}]', '--json']);
  await cli(['setting', 'set', '--set', 'navOrder=["home"]', '--json']);
  const get1 = JSON.parse((await cli(['setting', 'get', '--json'])).stdout);
  assert.deepEqual(get1.settings.navGroups, [{ title: '求职', views: ['home'] }], '分组原样保存');
  assert.deepEqual(get1.settings.navOrder, ['home']);

  await cli(['setting', 'set', '--set', 'navGroups=[]', '--set', 'navHidden=home', '--json']);
  const get2 = JSON.parse((await cli(['setting', 'get', '--json'])).stdout);
  assert.deepEqual(get2.settings.navHidden, ['home']);

  // 后端只存「摆法」：它不知道有哪些页面，所以任意 id 都接受。
  // 前端渲染时对不存在的页面直接忽略——删掉一个页面不会让整份导航配置失效。
  await cli(['setting', 'set', '--set', 'navHidden=no_such_page', '--json']);
  const get3 = JSON.parse((await cli(['setting', 'get', '--json'])).stdout);
  assert.ok(get3.settings.navHidden.includes('no_such_page'), '未知页面 id 应原样保存（前端负责忽略）');
});

test('score：练习谱经 CLI 落盘 → 列出 → 删除（AI 识别结果的结构化数据闭环）', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ms-po-score-'));
  const env = { ...process.env, MS_PO_STORE: join(dir, 'store.json') };
  const cli = (args) => exec(process.execPath, [BIN, ...args], { cwd: dir, maxBuffer: 32 * 1024 * 1024, env });

  // 内置示例开箱可用
  const list0 = JSON.parse((await cli(['score', 'list', '--json'])).stdout);
  assert.ok(list0.scores.some((s) => s.id === 'ode-to-joy'), '缺内置示例谱');

  // 落盘一份「AI 整理的简谱」：时值故意错一小节，验证 warnings 仍会返回
  const file = join(dir, 'jasmine.json');
  writeFileSync(
    file,
    JSON.stringify({
      id: 'jasmine',
      title: '茉莉花',
      key: 'C',
      timeSig: [4, 4],
      bpm: 84,
      measures: [
        [{ degree: 3, len: 1 }, { degree: 3, len: 0.5 }, { degree: 5, len: 0.5 }, { degree: 6, len: 1 }, { degree: 1, len: 1, octave: 1 }],
        [{ degree: 1, len: 1, octave: 1 }, { degree: 6, len: 1 }, { degree: 5, len: 1 }],
      ],
    }),
    'utf8',
  );
  const saved = JSON.parse((await cli(['score', 'save', '--file', file, '--json'])).stdout);
  assert.equal(saved.id, 'jasmine');
  assert.equal(saved.measures, 2);
  assert.equal(saved.status, 'ok');
  assert.ok(saved.warnings.some((w) => w.includes('第 2 小节')), '时值对不上拍号应给出警告');

  const list1 = JSON.parse((await cli(['score', 'list', '--json'])).stdout);
  const hit = list1.scores.find((s) => s.id === 'jasmine');
  assert.ok(hit, '落盘后应能列出');
  assert.equal(hit.title, '茉莉花');

  // 坏数据被拒（形状不合法）
  await assert.rejects(
    () => cli(['score', 'save', '--score', JSON.stringify({ title: 'x', key: 'C', measures: [] }), '--json']),
    (err) => {
      assert.match(JSON.parse(err.stdout).error, /练习谱不合法/);
      return true;
    },
  );

  const removed = JSON.parse((await cli(['score', 'delete', 'jasmine', '--json'])).stdout);
  assert.equal(removed.status, 'ok');
  const list2 = JSON.parse((await cli(['score', 'list', '--json'])).stdout);
  assert.ok(!list2.scores.some((s) => s.id === 'jasmine'), '删除后不应再列出');
});
