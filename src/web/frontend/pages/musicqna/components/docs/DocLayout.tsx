// 标准文档站外壳：左侧多级目录树 + 中间正文 + 右侧本页目录。
//
// 组件本身不认识任何一篇文档：树、正文、标题都来自 docs/types 的数据，
// 搜索、展开、上一页 / 下一页、锚点全部由树推导。新增文档只加数据。
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { flattenDocs, groupIds, type DocLeaf, type DocNode } from '../../docs/types';
import { headingsOf, renderDoc } from '../../docs/markdown';

type Props = {
  nodes: DocNode[];
  activeId: string;
  onSelect: (id: string) => void;
  /** 点正文里的 {{note:60}} 音名按钮时，在钢琴上试听 */
  onPlayNote: (midi: number) => void;
};

function matches(leaf: DocLeaf, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    leaf.title.toLowerCase().includes(q) ||
    leaf.summary?.toLowerCase().includes(q) ||
    leaf.trail.join(' ').toLowerCase().includes(q) ||
    leaf.md.toLowerCase().includes(q)
  );
}

function Tree({
  nodes,
  depth,
  activeId,
  open,
  onToggle,
  onSelect,
}: {
  nodes: DocNode[];
  depth: number;
  activeId: string;
  open: Set<string>;
  onToggle: (id: string) => void;
  onSelect: (id: string) => void;
}) {
  return (
    <ul className={`doc-tree depth-${depth}`}>
      {nodes.map((node) => {
        const group = Boolean(node.children?.length);
        const isOpen = open.has(node.id);
        return (
          <li key={node.id} className={group ? 'is-group' : 'is-page'}>
            {group ? (
              <button
                type="button"
                className={`doc-group${isOpen ? ' open' : ''}`}
                onClick={() => onToggle(node.id)}
                aria-expanded={isOpen}
              >
                <span className="doc-chev">{isOpen ? '▾' : '▸'}</span>
                {node.title}
              </button>
            ) : null}
            {node.md !== undefined ? (
              <button
                type="button"
                className={`doc-link${activeId === node.id ? ' on' : ''}${group ? ' under-group' : ''}`}
                onClick={() => onSelect(node.id)}
                aria-current={activeId === node.id ? 'page' : undefined}
              >
                {group ? '概述' : node.title}
              </button>
            ) : null}
            {group && isOpen ? (
              <Tree
                nodes={node.children!}
                depth={depth + 1}
                activeId={activeId}
                open={open}
                onToggle={onToggle}
                onSelect={onSelect}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export default function DocLayout({ nodes, activeId, onSelect, onPlayNote }: Props) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Set<string>>(() => new Set(groupIds(nodes)));
  const rootRef = useRef<HTMLDivElement>(null);
  const articleRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // 文档站惯例：/ 聚焦搜索，Esc 清空并收起
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
      if (event.key === '/' && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === 'Escape' && document.activeElement === searchRef.current) {
        setQuery('');
        searchRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const leaves = useMemo(() => flattenDocs(nodes), [nodes]);
  const active = leaves.find((d) => d.id === activeId) ?? leaves[0]!;
  const index = leaves.findIndex((d) => d.id === active.id);
  const prev = leaves[index - 1];
  const next = leaves[index + 1];
  const html = useMemo(() => renderDoc(active.md), [active.md]);
  const toc = useMemo(() => headingsOf(active.md), [active.md]);
  const results = useMemo(() => (query.trim() ? leaves.filter((leaf) => matches(leaf, query)) : []), [leaves, query]);

  const toggle = (id: string) =>
    setOpen((cur) => {
      const nextSet = new Set(cur);
      if (nextSet.has(id)) nextSet.delete(id);
      else nextSet.add(id);
      return nextSet;
    });

  const pick = (id: string) => {
    onSelect(id);
    // 正文在 .lab-work 这个滚动容器里；换页后回到顶部
    const scroller = rootRef.current?.closest('.lab-work');
    scroller?.scrollTo({ top: 0 });
  };

  // 目录树默认全部展开；用户折叠的分组只记在这个页面的 session 里

  const onBodyClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const note = target.closest<HTMLElement>('[data-midi]');
    if (note) {
      const midi = Number(note.dataset.midi);
      if (Number.isFinite(midi)) onPlayNote(midi);
      return;
    }
    const anchor = target.closest<HTMLAnchorElement>('a[href^="#"]');
    if (anchor) {
      const id = anchor.getAttribute('href')!.slice(1);
      const heading = articleRef.current?.querySelector<HTMLElement>(`[id="${id}"]`);
      if (heading) {
        event.preventDefault();
        heading.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  return (
    <div className="doc-shell" ref={rootRef}>
      <aside className="doc-side">
        <div className="doc-brand">
          <b>Cookbook</b>
          <span>乐理工作台速查</span>
        </div>
        <input
          ref={searchRef}
          className="doc-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索文档…（/）"
          aria-label="搜索文档"
        />
        <nav className="doc-nav" aria-label="文档目录">
          {query.trim() ? (
            <div className="doc-results">
              <span className="doc-results-count">{results.length} 篇匹配</span>
              {results.map((leaf) => (
                <button
                  type="button"
                  key={leaf.id}
                  className={`doc-result${leaf.id === active.id ? ' on' : ''}`}
                  onClick={() => {
                    pick(leaf.id);
                    setQuery('');
                  }}
                >
                  <b>{leaf.title}</b>
                  <em>{leaf.trail.join(' / ') || 'Cookbook'}</em>
                </button>
              ))}
              {!results.length ? <p className="doc-empty">没有匹配的文档。</p> : null}
            </div>
          ) : (
            <Tree nodes={nodes} depth={0} activeId={active.id} open={open} onToggle={toggle} onSelect={pick} />
          )}
        </nav>
      </aside>

      <article className="doc-main" ref={articleRef} key={active.id}>
        <div className="doc-crumb">
          Cookbook{active.trail.length ? ` / ${active.trail.join(' / ')}` : ''}
        </div>
        <header className="doc-head">
          {active.kicker ? <span className="doc-kicker">{active.kicker}</span> : null}
          <h1>{active.title}</h1>
          {active.summary ? <p>{active.summary}</p> : null}
        </header>
        <div className="doc-body" onClick={onBodyClick} dangerouslySetInnerHTML={{ __html: html }} />
        <footer className="doc-pager">
          {prev ? (
            <button type="button" className="doc-pager-btn" onClick={() => pick(prev.id)}>
              <span>← 上一篇</span>
              <b>{prev.title}</b>
            </button>
          ) : <span />}
          {next ? (
            <button type="button" className="doc-pager-btn next" onClick={() => pick(next.id)}>
              <span>下一篇 →</span>
              <b>{next.title}</b>
            </button>
          ) : null}
        </footer>
      </article>

      <aside className="doc-toc">
        <span className="doc-toc-title">本页目录</span>
        {toc.length ? (
          <ul>
            {toc.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                >
                  {item.text}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="doc-empty">这一页没有二级标题。</p>
        )}
      </aside>
    </div>
  );
}