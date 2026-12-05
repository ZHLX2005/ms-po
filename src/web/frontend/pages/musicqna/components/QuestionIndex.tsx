// 问题库页（#/musicqna）：一屏看到所有问题，点开一题就是完整的一题一页。
//
// 这一页是「有哪些问题」的目录页：搜索、标签、手册入口都在这里；
// 具体某一题的讲解 / 演示 / 钢琴批注全在题目页里，那一页不放任何切换条。
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import MusicModules from '../../../components/music-modules';
import { COOKBOOK_SLUG } from '../questions/registry';
import type { QuestionSpec, QTag } from '../types';

export default function QuestionIndex({ questions, tags }: { questions: QuestionSpec[]; tags: readonly QTag[] }) {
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
    <div className="lab-page">
      <header className="idx-head">
        <div className="idx-top">
          <MusicModules active="qna" />
          <div className="idx-actions">
            <Link className="idx-link" to={`/musicqna/${COOKBOOK_SLUG}`}>
              ▤ Cookbook 手册
            </Link>
            <Link className="inner-gear" to="/music-keys" state={{ from: '/musicqna' }} title="键盘与钢琴设置" aria-label="键盘与钢琴设置">
              ⚙
            </Link>
          </div>
        </div>

        <h1 className="idx-title">知识问答</h1>
        <p className="idx-sub">一题一页：点开一道题，讲解、演示、谱面和钢琴批注都在那一页里。</p>

        <div className="idx-filter">
          <input
            className="q-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="过滤问题：和弦 / 对比 / 音程…"
            aria-label="过滤问题"
          />
          {query || tag ? (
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
          ) : null}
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
        <div className="q-count">
          {filtered.length} / {questions.length} 个问题
        </div>
      </header>

      <main className="idx-body">
        <div className="idx-grid">
          {filtered.map((item, i) => (
            <article className="idx-card" key={item.slug}>
              <Link className="idx-card-link" to={`/musicqna/${item.slug}`}>
                <span className="idx-num">{String(i + 1).padStart(2, '0')}</span>
                <b className="idx-card-title">{item.prompt}</b>
                <span className="idx-card-meta">
                  {item.tags.map((t) => (
                    <b key={t}>{t}</b>
                  ))}
                </span>
              </Link>
            </article>
          ))}
        </div>
        {!filtered.length ? <div className="idx-empty">没有匹配的问题。换个关键词，或点「全部」。</div> : null}
      </main>
    </div>
  );
}
