// Cookbook 文档树：目录是数据，页面也是数据。
//
// 一个节点有 md 就是「可阅读的页面」，有 children 就是「分组」；两者可以同时存在
// （分组本身也能有一页概述）。左侧树、搜索、上一页 / 下一页、右侧本页目录全部由这棵树推导，
// 新增一篇文档 = 往数组里加一个节点，不需要改任何组件。

export type DocNode = {
  /** 全局唯一，同时用作 URL 的 ?doc= */
  id: string;
  title: string;
  /** 页面左上角的小字，例如「02 · 谱面基础」 */
  kicker?: string;
  /** 一句话摘要，出现在搜索结果与页面副标题 */
  summary?: string;
  /** Markdown 正文；有它才算一个可打开的页面 */
  md?: string;
  children?: DocNode[];
};

export type DocLeaf = {
  id: string;
  title: string;
  kicker?: string;
  summary?: string;
  md: string;
  /** 从根到父级的分组标题 */
  trail: string[];
};

/** 深度优先摊平成页面列表（保持树里的顺序，用于上一页 / 下一页）。 */
export function flattenDocs(nodes: DocNode[], trail: string[] = []): DocLeaf[] {
  const out: DocLeaf[] = [];
  for (const node of nodes) {
    if (node.md !== undefined) {
      out.push({
        id: node.id,
        title: node.title,
        kicker: node.kicker,
        summary: node.summary,
        md: node.md,
        trail,
      });
    }
    if (node.children?.length) {
      out.push(...flattenDocs(node.children, [...trail, node.title]));
    }
  }
  return out;
}

/** 树里所有分组 id，用来做默认展开。 */
export function groupIds(nodes: DocNode[]): string[] {
  return nodes.flatMap((n) => (n.children?.length ? [n.id, ...groupIds(n.children)] : []));
}