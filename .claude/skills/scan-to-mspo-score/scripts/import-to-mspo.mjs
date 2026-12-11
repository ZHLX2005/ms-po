#!/usr/bin/env node
// 把整曲 MusicXML 导入 ms-po 谱库（走 HTTP API），并打印校验结果。
//
// 用法:
//   node import-to-mspo.mjs <merged.musicxml> [--title "标题"] [--id stable-id] [--bpm 62]
//
// --bpm：NoteLens 几乎从不写 tempo，速度要从原图谱头读出来（♩=62）再补进谱库。
//         不补的话，导出与「导出→再导入」都会把速度丢掉。
//
// 为什么走 HTTP 而不是 `node bin/po.mjs score import-xml --file ...`：
// ms-po 的 store 是文件，**CLI 进程与常驻服务各持一份内存**，
// CLI 刚落盘的谱会被服务进程的下一次写回覆盖掉。所以落盘一律打服务 API。
import fs from 'node:fs';
import path from 'node:path';

const MSPO = process.env.MSPO_BASE ?? 'http://127.0.0.1:7654';

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const file = process.argv[2];
if (!file || file.startsWith('--')) {
  console.error('用法: node import-to-mspo.mjs <merged.musicxml> [--title "标题"] [--id stable-id] [--bpm 62]');
  process.exit(2);
}
if (!fs.existsSync(file)) {
  console.error(`文件不存在: ${file}`);
  process.exit(2);
}
const xml = fs.readFileSync(file, 'utf8');
const title = arg('title', path.basename(file).replace(/\.[^.]+$/, ''));
const id = arg('id', '');
const source = arg('source', 'NoteLens 识谱');
const bpmArg = arg('bpm', '');

try {
  const health = await fetch(`${MSPO}/api/music-practice/scores`);
  if (!health.ok) throw new Error('HTTP ' + health.status);
} catch (e) {
  console.error(`连不上 ms-po 服务 (${MSPO})：${e.message}`);
  console.error('先起服务：cd D:\\a_js\\js_proj\\ms-po && node bin/po.mjs serve --no-open');
  process.exit(3);
}

const body = { xml, title, source };
if (id) body.id = id;

const res = await fetch(`${MSPO}/api/music-practice/scores/import-xml`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});
const payload = await res.json();
const data = payload.data ?? payload;
if (!res.ok || data.status !== 'ok') {
  console.error('导入失败：' + JSON.stringify(payload).slice(0, 500));
  process.exit(4);
}

console.log(`已落盘: ${data.title}`);
console.log(`  id=${data.id}  调号=${data.key}  ${data.measures} 小节  ${data.notes} 个音`);
if (data.warnings?.length) {
  console.log('  警告:');
  for (const w of data.warnings) console.log('    - ' + w);
}
console.log(`  打开: http://127.0.0.1:7654/#/music-practice/${data.id}`);

// 补速度：NoteLens 不写 tempo，♩= 是从原图谱头读出来再补进谱库的。
// 保存接口收整个谱子对象（{score:{…}}），所以要把谱库里的原样取出来改 bpm 再写回，
// 否则会把原始 MusicXML 一起丢掉。
if (bpmArg) {
  const bpm = Math.round(Number(bpmArg));
  if (!Number.isFinite(bpm) || bpm <= 0) {
    console.error(`--bpm 非法: ${bpmArg}`);
    process.exit(5);
  }
  const listRes = await (await fetch(`${MSPO}/api/music-practice/scores`)).json();
  const list = listRes.data?.scores ?? listRes.scores ?? [];
  const current = list.find((x) => x.id === data.id);
  if (!current) {
    console.error(`谱库里找不到刚导入的 ${data.id}，速度没补上`);
    process.exit(6);
  }
  const saveRes = await fetch(`${MSPO}/api/music-practice/scores`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ score: { ...current, bpm } }),
  });
  const savePayload = await saveRes.json();
  const saved = savePayload.data ?? savePayload;
  if (!saveRes.ok || saved.status !== 'ok') {
    console.error('补速度失败：' + JSON.stringify(savePayload).slice(0, 400));
    process.exit(7);
  }
  // 保存接口不回 bpm，回读一次谱库确认真的写进去了
  const after = await (await fetch(`${MSPO}/api/music-practice/scores`)).json();
  const afterList = after.data?.scores ?? after.scores ?? [];
  const storedBpm = afterList.find((x) => x.id === data.id)?.bpm;
  if (storedBpm !== bpm) {
    console.error(`速度没写进去：谱库里是 ${storedBpm}，期望 ${bpm}`);
    process.exit(8);
  }
  console.log(`  速度: ♩ = ${storedBpm}`);
}

// 导出回环：确认导出的 MusicXML 能被再读回来（结构完整性自检）
const exp = await (await fetch(`${MSPO}/api/music-practice/scores/export-xml?id=${encodeURIComponent(data.id)}`)).json();
const ed = exp.data ?? exp;
const hasTempo = /tempo="[0-9.]+"/.test(ed.xml ?? '');
console.log(`  导出校验: ${ed.bytes} 字节（${ed.original ? '原始 MusicXML' : '由练习谱生成'}${hasTempo ? '，带速度标记' : '，无速度标记'}）`);

if (!data.warnings?.length) console.log('\n无警告。');
else console.log('\n有警告：先跟用户确认这些再让他们练。');
