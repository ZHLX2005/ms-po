// 问题库页（#/musicqna）：两行头部 + 场景知识点 + 全部单题。
//
// 头部只占两行：第一行是模块切换 + 一句话介绍，第二行是搜索 + 标签 + 计数；
// 下面全部交给卡片。场景题（visual: 'scenario'）单独置顶成一张宽卡，
// 把一组相关单题压成一个「知识点」，单题仍然保留自己的深链。
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import MusicModules from '../../../components/music-modules';
import { COOKBOOK_SLUG } from '../questions/registry';
import type { QuestionSpec, QTag } from '../types';

function Card({ item, index, label }: { item: QuestionSpec; index: number; label?: string }) {
  return (
    <article className="idx-card">
      <Link className="idx-card-link" to={`/musicqna/${item.slug}`}>
        <span className="idx-num">{label ?? String(index + 1).padStart(2, '0')}</span>
        <b className="idx-card-title">{item.prompt}</b>
        <span className="idx-card-meta">
          {item.tags.map((t) => (
            <b key={t}>{t}</b>
          ))}
        </span>
      </Link>
    </article>
  );
}

function ScenarioCard({ item }: { item: QuestionSpec }) {
  const blocks = item.scenario?.blocks ?? [];
  return (
    <article className="sc-card">
      <div className="sc-card-top">
        <span>知识点场景 · {blocks.length} 个区块</span>
        <span className="idx-num">组合条目</span>
      </div>
      <h2>
        <Link to={`/musicqna/${item.slug}`}>{item.prompt}</Link>
      </h2>
      <p>{item.intro}</p>
      <div className="sc-card-chips">
        {blocks.map((block) => (
          <b key={`${block.kind}-${block.title}`}>{block.title}</b>
        ))}
      </div>
    </article>
  );
}

export default function QuestionIndex({ questions, tags }: { questions: QuestionSpec[]; tags: readonly QTag[] }) {
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<QTag | ''>('');
  const absorbedRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    document.title = '知识问答 · ms-po';
  }, []);

  // 搜索时把「场景内单题」展开；清空搜索时收起。用 ref 设置，保留用户手动开合的能力。
  useEffect(() => {
    if (absorbedRef.current) absorbedRef.current.open = Boolean(query.trim());
  }, [query]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return questions.filter((item) => {
      if (tag && !item.tags.includes(tag)) return false;
      if (!q) return true;
      const scenarioText = item.scenario?.blocks.map((block) => `${block.title} ${'md' in block ? block.md : ''}`).join(' ') ?? '';
      return (
        item.prompt.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        item.tags.join(' ').toLowerCase().includes(q) ||
        item.facts.join(' ').toLowerCase().includes(q) ||
        item.intro.toLowerCase().includes(q) ||
        scenarioText.toLowerCase().includes(q)
      );
    });
  }, [questions, query, tag]);

  // 过滤 / 标签态也保持同样的分组：场景仍是宽卡，相关单题仍折叠。
  const scenarios = filtered.filter((item) => item.visual === 'scenario');
  const visibleScenarios = new Set(scenarios.map((item) => item.slug));
  const orderOf = useMemo(() => new Map(questions.map((item, i) => [item.slug, i + 1])), [questions]);
  const absorbedAll = filtered.filter((item) => item.visual !== 'scenario' && item.scenarioOf);
  // 只有「它所属的场景卡也在当前结果里」的单题才折叠；否则回落到普通卡
  const absorbed = absorbedAll.filter((item) => item.scenarioOf && visibleScenarios.has(item.scenarioOf));
  const plain = filtered.filter(
    (item) => item.visual !== 'scenario' && !(item.scenarioOf && visibleScenarios.has(item.scenarioOf)),
  );

  return (
    <div className="lab-page">
      <header className="idx-head idx-compact">
        <div className="qc-row1">
          <MusicModules active="qna" />
          <div className="qc-title">
            <h1 className="qc-title-h1">知识问答</h1>
            <span>一题一页：讲解、演示、谱面和钢琴批注都在那一页里</span>
          </div>
          <div className="idx-actions">
            <Link className="idx-link" to={`/musicqna/${COOKBOOK_SLUG}`}>
              ▤ Cookbook 手册
            </Link>
            <Link className="inner-gear" to="/music-keys" state={{ from: '/musicqna' }} title="键盘与钢琴设置" aria-label="键盘与钢琴设置">
              ⚙
            </Link>
          </div>
        </div>

        <div className="qc-row2">
          <div className="idx-filter">
            <input
              className="q-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="过滤问题：和弦 / 调号 / 五线谱…"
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
            {absorbed.length ? ` · ${absorbed.length} 道在场景内` : ''}
          </div>
        </div>
      </header>

      <main className="idx-body">
        <div className="idx-grid">
          {scenarios.map((item) => (
            <ScenarioCard key={item.slug} item={item} />
          ))}
          {absorbed.length ? (
            <details className="qc-absorbed" ref={absorbedRef}>
              <summary>
                场景内单题 · {absorbed.length} 道
                <span>已并入场景，仍可单独打开</span>
              </summary>
              <div className="idx-grid qc-absorbed-grid">
                {absorbed.map((item, i) => (
                  <Card
                    key={item.slug}
                    item={item}
                    index={i}
                    label={`S${String(orderOf.get(item.slug) ?? i + 1).padStart(2, '0')}`}
                  />
                ))}
              </div>
            </details>
          ) : null}
          {plain.length ? (
            <div className="qc-section">
              <b>全部单题</b>
              <span>{plain.length} 道 · 点开就是一题一页</span>
            </div>
          ) : null}
          {plain.map((item, i) => (
            <Card key={item.slug} item={item} index={i} />
          ))}
        </div>
        {!filtered.length ? <div className="idx-empty">没有匹配的问题。换个关键词，或点「全部」。</div> : null}
      </main>
    </div>
  );
}
