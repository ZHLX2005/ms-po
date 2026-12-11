#!/usr/bin/env node
// 把本地谱库（~/.ms-po/store.json 的 musicScores）全量并入随包内置谱
// assets/ms-po/builtin-scores.json。
//
// 为什么要有这一步（用户长期习惯）：本地识谱 / 手改的谱子不能只留在本机 store，
// 必须打进包里当默认——新机器、新服务器 `npx ms-po serve` 起来就有这些谱。
// 合并规则：同 id 以 store 版本为准（store 是用户当前在用的最新版）；
// builtin 里有而 store 没有的条目保留；新 id 追加在末尾。
//
// 用法（仓库根目录）:
//   node .claude/skills/scan-to-mspo-score/scripts/export-builtin.mjs
// 可选环境变量:
//   MSPO_STORE  覆盖 store.json 路径（默认 C:\Users\zhlx\.ms-po\store.json）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../../..');
const builtinPath = path.join(repoRoot, 'assets', 'ms-po', 'builtin-scores.json');
const storePath = process.env.MSPO_STORE ?? 'C:/Users/zhlx/.ms-po/store.json';

if (!fs.existsSync(storePath)) {
  console.error(`找不到 store: ${storePath}`);
  process.exit(2);
}
const builtin = JSON.parse(fs.readFileSync(builtinPath, 'utf8'));
const store = JSON.parse(fs.readFileSync(storePath, 'utf8'));
const stored = Array.isArray(store.musicScores) ? store.musicScores : [];

const byId = new Map();
for (const s of builtin) byId.set(s.id, s);
let updated = 0;
let added = 0;
for (const s of stored) {
  if (!s?.id || !Array.isArray(s.measures)) {
    console.warn('跳过坏条目:', s?.id ?? '(无 id)');
    continue;
  }
  if (byId.has(s.id)) updated += 1;
  else added += 1;
  byId.set(s.id, s);
}
const order = [
  ...builtin.map((s) => s.id),
  ...stored.map((s) => s.id).filter((id) => !builtin.some((b) => b.id === id)),
];
const merged = order.map((id) => byId.get(id)).filter(Boolean);

fs.writeFileSync(builtinPath, JSON.stringify(merged));
console.log(`builtin 写入 ${merged.length} 首（store 更新 ${updated}，新增 ${added}）: ${builtinPath}`);
for (const s of merged) {
  console.log(`  - ${s.id}  ${s.title}  ${s.measures.length} 小节  bpm=${s.bpm ?? '-'}`);
}
console.log('\n下一步：git add assets/ms-po/builtin-scores.json 并随版本提交、部署。');
