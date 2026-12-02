// 左侧问题库：搜索 + 标签过滤 + 一题一行。没有页面标题栏，过滤条就是入口。
import { useMemo, useState } from 'react';
import type { QuestionSpec, QTag } from '../types';

type Props = {
  questions: QuestionSpec[];
  activeSlug: string;
  tags: readonly QTag[];
  settingsActive: boolean;
  cookbookActive: boolean;
  onSelect: (slug: string) => void;
  onSettings: () => void;
  onCookbook: () => void;
};

export default function QuestionList({
  questions,
  activeSlug,
  tags,
  settingsActive,
  cookbookActive,
  onSelect,
  onSettings,
  onCookbook,
}: Props) {
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<QTag | ''>('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return questions.filter((item) => {
      if (tag && !item.tags.includes(tag)) return false;
      if (!q) return true;
      return (
        item.prompt.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        item.tags.join(' ').toLowerCase().includes(q) ||
        item.facts.join(' ').toLowerCase().includes(q)
      );
    });
  }, [questions, query, tag]);

  return (
    <aside className="q-index">
      <div className="q-filter">
        <div className="q-filter-row">
          <input
            className="q-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="过滤问题：和弦 / 对比 / 音程…"
            aria-label="过滤问题"
          />
          {(query || tag) && (
            <button
              type="button"
              className="q-clear"
              onClick={() => {
                setQuery('');
                setTag('');
              }}
            >
              清空
            </button>
          )}
        </div>
        <div className="q-tags">
          <button type="button" className={`q-tag${tag === '' ? ' on' : ''}`} onClick={() => setTag('')}>
            全部
          </button>
          {tags.map((t) => (
            <button type="button" key={t} className={`q-tag${tag === t ? ' on' : ''}`} onClick={() => setTag(tag === t ? '' : t)}>
              {t}
            </button>
          ))}
        </div>
        <div className="q-count">{filtered.length} / {questions.length} 个问题</div>
      </div>

      <div className="q-list">
        {filtered.map((item, i) => (
          <button
            type="button"
            key={item.slug}
            className={`q-item${item.slug === activeSlug ? ' on' : ''}`}
            onClick={() => onSelect(item.slug)}
          >
            <span className="q-num">{String(i + 1).padStart(2, '0')}</span>
            <span className="q-item-main">
              <span className="q-item-title">{item.prompt}</span>
              <span className="q-item-tags">{item.tags.join(' · ')}</span>
            </span>
          </button>
        ))}
        {!filtered.length && <div className="q-empty">没有匹配的问题。换个关键词，或点「全部」。</div>}
      </div>

      <div className="q-index-foot">
        <button type="button" className={`q-settings q-cookbook${cookbookActive ? ' on' : ''}`} onClick={onCookbook}>
          <span className="q-gear">▤</span>
          <span>
            <b>Cookbook 手册</b>
            <em>键盘 / 五线谱 / 加题 / 排查</em>
          </span>
        </button>
        <button type="button" className={`q-settings${settingsActive ? ' on' : ''}`} onClick={onSettings}>
          <span className="q-gear">⚙</span>
          <span>
            <b>键盘绑定 / 钢琴设置</b>
            <em>C4 上下邻键、Shift 取上一键</em>
          </span>
        </button>
      </div>
    </aside>
  );
}
