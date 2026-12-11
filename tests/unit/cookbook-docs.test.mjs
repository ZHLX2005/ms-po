// Cookbook：文档源已经从 TS 数组搬到 docs/*.md（VitePress），这里校验「配置 ↔ 文件」对得上。
//
// 三件事：
//   1. sidebar.json（唯一的导航配置）里每个 link 都有对应的 md，反之没有孤儿页；
//   2. 迁移没有漏记号：不该再有 {{note:…}} / {{kbd:…}}；
//   3. 音名拼写保真（C♭ 不能回退成 B4）、多级目录还在。
//
// 后半段的 renderDoc 测试仍然针对「场景里的内联 Markdown」——那条管线还活着（ScenarioView 用），
// 和文档站无关。
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DOCS = join(ROOT, 'docs');

const { headingsOf, renderDoc } = await import('../../src/web/frontend/pages/musicqna/docs/markdown.ts');

const sidebar = JSON.parse(readFileSync(join(DOCS, 'sidebar.json'), 'utf8'));

/** 摊平 sidebar，收集 link（'/keys' → 'keys'）与层级深度。 */
function walk(nodes, depth = 1, out = []) {
  for (const n of nodes) {
    if (n.link) out.push({ text: n.text, id: n.link.replace(/^\//, ''), depth });
    if (n.items) walk(n.items, depth + 1, out);
  }
  return out;
}

const links = walk(sidebar);
const files = readdirSync(DOCS).filter((f) => f.endsWith('.md') && f !== 'index.md');
const body = (id) => readFileSync(join(DOCS, `${id}.md`), 'utf8');

test('sidebar.json 是唯一导航真相：每个 link 有 md，每篇 md 也都在 sidebar 里', () => {
  const ids = links.map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length, 'sidebar 里 link 不能重复');
  for (const id of ids) assert.ok(files.includes(`${id}.md`), `sidebar 指向了不存在的 ${id}.md`);
  for (const f of files) assert.ok(ids.includes(f.replace(/\.md$/, '')), `${f} 没挂进 sidebar`);
});

test('每篇文档都有 frontmatter 标题与正文', () => {
  for (const f of files) {
    const md = readFileSync(join(DOCS, f), 'utf8');
    assert.match(md, /^---\ntitle: ".+"/, `${f} 缺 frontmatter title`);
    assert.ok(md.replace(/^---[\s\S]*?---/, '').trim().length > 40, `${f} 正文太短`);
  }
});

test('迁移干净：没有遗留的 {{note:}} / {{kbd:}} 记号', () => {
  const all = files.map((f) => readFileSync(join(DOCS, f), 'utf8')).join('\n');
  assert.doesNotMatch(all, /\{\{(note|kbd):/);
  assert.match(all, /<kbd>z<\/kbd>/, '键帽要落成真正的 <kbd>');
  assert.match(all, /<Note m="\d+"/, '音名要落成 Note 组件');
});

test('目录仍是多级：至少有一页在三级', () => {
  assert.ok(links.some((l) => l.depth >= 3), '需要至少一个「分组 → 分组 → 页面」');
  assert.ok(links.some((l) => l.id === 'key-signature-basics'));
  assert.ok(links.some((l) => l.id === 'key-signature-table'));
});

test('调号表在，且主音按调号拼写：C♭ 写 C♭5 而不是等音的 B4', () => {
  const md = body('key-signature-table');
  assert.match(md, /15 个调号全表/);
  assert.match(md, /<Note m="71" label="C♭5" \/>/);
  assert.match(md, /<Note m="66" label="G♭4" \/>/);
  assert.match(md, /<Note m="61" label="D♭4" \/>/);
  assert.doesNotMatch(md, /C♭5 \| B4/, 'C♭ 不能回退到 noteName 的 B4');
});

test('Markdown：{{note:60}} 渲染成可点音名，{{kbd:z}} 渲染成键帽', () => {
  const html = renderDoc('从 {{note:60}} 开始，按 {{kbd:z}}。');
  assert.match(html, /<button[^>]*data-midi="60"[^>]*>C4<\/button>/);
  assert.match(html, /<kbd>z<\/kbd>/);
});

test('Markdown：{{note:71:C♭5}} 保留调号拼写（用冒号，不破坏表格）', () => {
  const html = renderDoc('| 调号 | 主音 |\n| --- | --- |\n| **C♭** | {{note:71:C♭5}} |');
  assert.match(html, /data-midi="71"[^>]*>C♭5<\/button>/);
  assert.doesNotMatch(html, /\{\{note/);
});

test('Markdown：二级标题自动带 id，右侧本页目录能对上', () => {
  const md = '## 音名与唱名\n\n内容\n\n## 怎么反推主音\n';
  const html = renderDoc(md);
  assert.match(html, /<h2 id="音名与唱名">/);
  assert.deepEqual(
    headingsOf(md).map((h) => h.id),
    ['音名与唱名', '怎么反推主音'],
  );
});
