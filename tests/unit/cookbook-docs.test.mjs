// Cookbook 文档树与 Markdown 渲染：目录 id 唯一、三级层级存在、音名按钮与标题锚点可用。
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { COOKBOOK_DOCS } = await import('../../src/web/frontend/pages/musicqna/docs/cookbook.ts');
const { flattenDocs } = await import('../../src/web/frontend/pages/musicqna/docs/types.ts');
const { headingsOf, renderDoc } = await import('../../src/web/frontend/pages/musicqna/docs/markdown.ts');

const leaves = flattenDocs(COOKBOOK_DOCS);

test('文档树：id 全局唯一，每页都有标题与正文', () => {
  const ids = leaves.map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length, '文档 id 不能重复');
  for (const leaf of leaves) {
    assert.ok(leaf.title.length > 1, `${leaf.id} 缺标题`);
    assert.ok(leaf.md.trim().length > 40, `${leaf.id} 正文太短`);
  }
});

test('目录支持多级层级：至少有一页在三级或更深', () => {
  assert.ok(leaves.some((leaf) => leaf.trail.length >= 2), '需要至少一个「分组 → 分组 → 页面」的三级节点');
  assert.ok(leaves.some((leaf) => leaf.id === 'key-signature-basics'));
  assert.ok(leaves.some((leaf) => leaf.id === 'key-signature-table'));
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

test('标题里的粗体 / 行内代码不改变锚点 id：正文与目录用同一条纯文本管道', () => {
  const md = '## **音名**与`唱名`\n\n内容\n';
  const html = renderDoc(md);
  assert.match(html, /<h2 id="音名与唱名">/);
  assert.deepEqual(headingsOf(md).map((h) => h.id), ['音名与唱名']);
  assert.equal(headingsOf(md)[0].text, '音名与唱名');
});

test('目录与正文共用 marked 的标题判定：围栏代码块里的 ## 不算标题，Setext 标题算', () => {
  const md = '```\n## not a heading\n```\n\nSetext H2\n---------\n\n## real\n';
  assert.deepEqual(headingsOf(md).map((h) => h.id), ['setext-h2', 'real']);
  const html = renderDoc(md);
  assert.match(html, /<h2 id="setext-h2">/);
  assert.doesNotMatch(html, /id="not-a-heading"/);
});

test('生成的表格不是手抄：15 个调号表与两套谱号表都在', () => {
  const all = leaves.map((leaf) => leaf.md).join('\n');
  assert.match(all, /15 个调号全表/);
  assert.match(all, /\*\*C♭\*\*/);
  assert.match(all, /\*\*C♯\*\*/);
  assert.match(all, /高音谱表（G clef）/);
  assert.match(all, /{{note:60}}/);
  assert.doesNotMatch(all, /调号全链路/, '文档不能指路到不存在的场景名');
});

test('调号表主音按调号拼写：C♭ 写 C♭5，而不是等音的 B4', () => {
  const page = leaves.find((leaf) => leaf.id === 'key-signature-table');
  assert.ok(page);
  assert.match(page.md, /\{\{note:71:C♭5\}\}/);
  assert.match(page.md, /\{\{note:66:G♭4\}\}/);
  assert.match(page.md, /\{\{note:61:D♭4\}\}/);
  assert.doesNotMatch(page.md, /\{\{note:71\}\}/, 'C♭ 不能回退到 noteName 的 B4');
  assert.doesNotMatch(page.md, /C♭ \| .*\| B4 \|/);
});