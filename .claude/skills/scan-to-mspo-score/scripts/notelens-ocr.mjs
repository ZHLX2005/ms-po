#!/usr/bin/env node
// 把 PDF / 图片乐谱交给本机 NoteLens 识谱，产出整曲 merged.musicxml。
//
// 用法:
//   node notelens-ocr.mjs <文件.pdf|文件.png|文件.jpg> [更多文件...] [--title "标题"] [--timeout 1800]
//
// 多个文件 = 多页谱，按顺序一次提交（NoteLens 的 files 字段可多个）。
// 源文件与 --flag 的先后顺序随意。
//
// 只用 Node 内置能力（fetch / FormData / fs），不引第三方包。
// 识谱由 NoteLens 本地服务完成：几何引擎定轨切行 + 多模态模型读音高，
// 一次 job 可能跑几分钟到十几分钟，脚本会一直轮询到完成或超时。
import fs from 'node:fs';
import path from 'node:path';

const NOTELENS = process.env.NOTELENS_BASE ?? 'http://127.0.0.1:8000';

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

// 位置参数 = 源文件（多页谱按顺序一次传进来）。
// 带值 flag 后面那个值不能当文件，所以先记下哪些 flag 要吃值。
const VALUE_FLAGS = new Set(['--title', '--timeout']);
const files = [];
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) {
    if (VALUE_FLAGS.has(a)) i++; // 跳过 flag 的值
    continue;
  }
  files.push(a);
}
if (!files.length) {
  console.error('用法: node notelens-ocr.mjs <文件.pdf|文件.png> [更多文件...] [--title "标题"] [--timeout 秒]');
  process.exit(2);
}
for (const f of files) {
  if (!fs.existsSync(f)) {
    console.error(`文件不存在: ${f}`);
    process.exit(2);
  }
}
const title = arg('title', path.basename(files[0]).replace(/\.[^.]+$/, ''));
const timeoutSec = Number(arg('timeout', '1800'));

// 1) 探活 + 看模型配置（没配好就直接说清楚，别等半小时才发现是空跑）
try {
  const health = await fetch(`${NOTELENS}/api/llm/config`);
  const hj = await health.json();
  const cfg = hj.config ?? hj;
  if (!cfg.enabled || !cfg.has_api_key) {
    console.error('NoteLens 没配好外部模型：enabled=' + cfg.enabled + ' has_api_key=' + cfg.has_api_key);
    console.error('先写好 ' + 'D:\\app\\NoteLens\\outputs\\llm_config.json' + ' 再跑（字段见 references/local-env.md）。');
    process.exit(3);
  }
  console.log(`模型: ${cfg.model} / 视觉 ${cfg.vision_model} @ ${cfg.base_url}`);
} catch (e) {
  console.error(`连不上 NoteLens (${NOTELENS})：${e.message}`);
  console.error('先起服务：cd D:\\app\\NoteLens && .\\NoteLens.exe');
  process.exit(3);
}

// 2) 提交 job（files 可多个：多页谱一次传进来，一次 job 出整曲）
const form = new FormData();
for (const f of files) {
  const buf = fs.readFileSync(f);
  form.append('files', new Blob([buf]), path.basename(f));
}
// 参数含义见 references/notelens-api.md；这里用适合「整首练习谱」的默认值
form.append('detector', '28m');
form.append('merge_overlapping_staves', 'true');
form.append('enable_rhythm', 'true');
form.append('enable_onset', 'true');
form.append('enable_pos_fallback', 'true');
form.append('enable_text_ocr', 'false'); // 谱面上的说明文字不参与识别
form.append('split_lines', '{}');
form.append('split_lines_notes_only', 'true');
form.append('page_workers', '1');

const t0 = Date.now();
const up = await fetch(`${NOTELENS}/api/jobs`, { method: 'POST', body: form });
if (!up.ok) {
  console.error('提交 job 失败：' + up.status + ' ' + (await up.text()).slice(0, 300));
  process.exit(4);
}
const job = await up.json();
const jobId = job.job_id;
console.log(`job ${jobId} 已提交（${job.total_pages} 页），开始轮询…`);

// 3) 轮询到完成
let last = '';
let info = null;
while (Date.now() - t0 < timeoutSec * 1000) {
  const r = await fetch(`${NOTELENS}/api/jobs/${jobId}`);
  const j = await r.json();
  info = j;
  const line = `status=${j.status} ${j.done_pages}/${j.total_pages} ${j.message ?? ''}`;
  if (line !== last) {
    console.log(`[${Math.round((Date.now() - t0) / 1000)}s] ${line}`);
    last = line;
  }
  if (j.status === 'done' || j.status === 'error' || j.status === 'failed') break;
  await new Promise((r2) => setTimeout(r2, 15000));
}

if (!info || info.status !== 'done') {
  console.error(`job ${jobId} 未成功：${info?.status} ${info?.message ?? ''}`);
  process.exit(5);
}

// 4) 产物路径
const outDir = path.join('D:\\app\\NoteLens\\outputs\\jobs', jobId, 'out');
const xml = path.join(outDir, 'merged.musicxml');
if (!fs.existsSync(xml)) {
  console.error(`job 完成但找不到产物：${xml}`);
  console.error('目录内容：' + fs.readdirSync(outDir).join(', '));
  process.exit(6);
}
console.log('\n整曲 MusicXML: ' + xml);
console.log('标题建议: ' + title);
console.log('下一步: node import-to-mspo.mjs "' + xml + '" --title "' + title + '"');
