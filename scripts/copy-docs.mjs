// 把 VitePress 的构建产物拷进面板的静态目录：dist/web/public/cookbook。
//
// 顺序很重要：vite build 会清空 dist/web/public，所以文档站必须在它之后构建 / 拷贝。
// 目标目录先删再拷，避免上一版多出来的页面残留（侧栏对不上）。
import { cpSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const from = join(ROOT, 'docs', '.vitepress', 'dist');
const to = join(ROOT, 'dist', 'web', 'public', 'cookbook');

if (!existsSync(from)) {
  console.error('没找到 docs/.vitepress/dist —— 先跑 vitepress build docs');
  process.exit(1);
}

rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
console.log('cookbook →', to);
