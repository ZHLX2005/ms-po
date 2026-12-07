// Markdown 渲染：用开源库 marked（GFM）把文档正文变成 HTML，再补两个本地小语法：
//
//   {{note:60}}         → 可点的音名按钮（点一下在钢琴上试听）
//   {{note:60:C4}}      → 指定显示文字（用冒号，避免和 Markdown 表格的 | 冲突）
//   {{kbd:Shift}}       → 键帽
//
// 文档是仓库里的静态文本，不是用户输入，所以直接 dangerouslySetInnerHTML；
// 如果以后要渲染外部 / 用户内容，这里必须加 DOMPurify 之类的清洗。
import { Marked } from 'marked';
import { noteName } from '../../../components/theory/theory';

const NOTE_RE = /^\{\{note:(\d+)(?::([^}|]+))?\}\}/;
const KBD_RE = /^\{\{kbd:([^}|]+)\}\}/;

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const marked = new Marked({
  gfm: true,
  breaks: false,
  extensions: [
    {
      name: 'note',
      level: 'inline',
      start(src: string) {
        const at = src.indexOf('{{note:');
        return at < 0 ? undefined : at;
      },
      tokenizer(src: string) {
        const m = NOTE_RE.exec(src);
        if (!m) return undefined;
        return { type: 'note', raw: m[0], midi: Number(m[1]), label: m[2] };
      },
      renderer(token) {
        const midi = Number(token.midi);
        const label = escapeHtml(String(token.label ?? noteName(midi)));
        return `<button type="button" class="cb-note" data-midi="${midi}" title="试听 ${label}">${label}</button>`;
      },
    },
    {
      name: 'kbd',
      level: 'inline',
      start(src: string) {
        const at = src.indexOf('{{kbd:');
        return at < 0 ? undefined : at;
      },
      tokenizer(src: string) {
        const m = KBD_RE.exec(src);
        if (!m) return undefined;
        return { type: 'kbd', raw: m[0], text: m[1] };
      },
      renderer(token) {
        return `<kbd>${escapeHtml(String(token.text))}</kbd>`;
      },
    },
  ],
});

/** 标题 → 稳定的锚点 id；中英文都保留，空白与标点归一成连字符。 */
export function slugify(text: string): string {
  return text
    .replace(/<[^>]*>/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

/** 把标题 HTML 变成纯文本；正文锚点与右侧目录必须走同一条路，否则 id 会对不上。 */
function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/** Markdown → HTML；给二 / 三级标题补 id，右侧「本页目录」才能跳。 */
export function renderDoc(md: string): string {
  const html = String(marked.parse(md, { async: false }));
  const withIds = html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_m, depth: string, inner: string) => {
    return `<h${depth} id="${slugify(plainText(inner))}">${inner}</h${depth}>`;
  });
  // 宽表（15 个调号）在窄屏上单独横向滚动，不把整页撑出横向滚动条
  return withIds.replace(/<table>/g, '<div class="doc-tablewrap"><table>').replace(/<\/table>/g, '</table></div>');
}

export type DocHeading = { id: string; text: string };

/** 从 Markdown 里抽出二 / 三级标题，供右侧目录使用。
 *  直接复用 renderDoc 的产物：代码块里的 `##`、Setext 标题等都由 marked 统一判定。 */
export function headingsOf(md: string): DocHeading[] {
  const html = renderDoc(md);
  const out: DocHeading[] = [];
  for (const m of html.matchAll(/<h([23]) id="([^"]*)">([\s\S]*?)<\/h\1>/g)) {
    out.push({ id: m[2]!, text: plainText(m[3]!) });
  }
  return out;
}