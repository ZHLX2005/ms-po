// 音程模块：两个键的距离 + 听辨训练。钢琴既是指挥棒也是答题板。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chip, ChipRow, Note, Panel, Side, Stage, Stat, type PanelApi } from '../ui';
import type { MarkMap } from '../components/Piano';
import { INTERVALS, freqOf, intervalBySemis, noteName, pcOf, pitchClassName } from '../theory';

type Mode = 'explore' | 'train';
type Question = { root: number; semis: number; options: number[]; answer: number };

export default function IntervalsPanel({ api }: { api: PanelApi }) {
  const [mode, setMode] = useState<Mode>('explore');
  const [root, setRoot] = useState<number | null>(null);
  const [top, setTop] = useState<number | null>(null);
  const [q, setQ] = useState<Question | null>(null);
  const [phase, setPhase] = useState<'idle' | 'answering' | 'answered'>('idle');
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(() => Number(localStorage.getItem('ms-po.interval.score') || 0));
  const [streak, setStreak] = useState(0);
  const timers = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }, []);
  useEffect(() => () => clearTimers(), [clearTimers]);

  const semis = root !== null && top !== null ? Math.abs(top - root) : null;
  const interval = semis !== null ? intervalBySemis(semis) : null;

  const marks = useMemo(() => {
    const m: MarkMap = {};
    if (root !== null) m[root] = { tone: 'root', dot: true, label: '根', sub: noteName(root) };
    if (top !== null) m[top] = { tone: 'accent', dot: true, label: '程', sub: noteName(top) };
    return m;
  }, [root, top]);

  useEffect(() => {
    api.setMarks(marks);
    return () => api.setMarks({});
  }, [api, marks]);

  const playPair = useCallback(
    (a: number, b: number, style: 'up' | 'down' | 'block') => {
      clearTimers();
      if (style === 'block') {
        api.playNote(a, { ms: 900, velocity: 0.85 });
        timers.current.push(window.setTimeout(() => api.playNote(b, { ms: 900, velocity: 0.85 }), 30));
      } else {
        const first = style === 'down' ? b : a;
        const second = style === 'down' ? a : b;
        api.playNote(first, { ms: 700 });
        timers.current.push(window.setTimeout(() => api.playNote(second, { ms: 700 }), 520));
      }
    },
    [api, clearTimers],
  );

  useEffect(() => {
    if (mode !== 'explore') return;
    api.setKeyHandler((midi) => {
      if (root === null || root === midi) {
        setRoot(midi);
        setTop(null);
        return;
      }
      setTop(midi);
    });
    return () => api.setKeyHandler(null);
  }, [api, mode, root]);

  const newQuestion = useCallback(() => {
    const r = 48 + Math.floor(Math.random() * 21); // C3..B4
    const s = 1 + Math.floor(Math.random() * 12); // 1..12 半音
    const correct = intervalBySemis(s);
    const pool = INTERVALS.filter((i) => i.name !== correct.name);
    const distractors = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    const options = [correct, ...distractors].map((i) => i.semis);
    const answer = options.indexOf(correct.semis);
    setQ({ root: r, semis: s, options, answer });
    setPhase('answering');
    setPicked(null);
    clearTimers();
    api.playNote(r, { ms: 650, velocity: 0.85 });
    timers.current.push(window.setTimeout(() => api.playNote(r + s, { ms: 650, velocity: 0.85 }), 620));
  }, [api, clearTimers]);

  const answer = (idx: number) => {
    if (!q || phase !== 'answering') return;
    setPicked(idx);
    setPhase('answered');
    if (idx === q.answer) {
      const next = score + 1;
      setScore(next);
      localStorage.setItem('ms-po.interval.score', String(next));
      setStreak((s) => s + 1);
    } else {
      setStreak(0);
    }
  };

  return (
    <Panel>
      <Side kicker="03 · INTERVALS" title="音程">
        <Note>{api.content['intervals.intro']}</Note>
        <ChipRow>
          <Chip on={mode === 'explore'} onClick={() => { setMode('explore'); setPhase('idle'); clearTimers(); }}>自由探索</Chip>
          <Chip on={mode === 'train'} onClick={() => { setMode('train'); setQ(null); setPhase('idle'); setRoot(null); setTop(null); clearTimers(); }}>
            听辨训练
          </Chip>
        </ChipRow>

        {mode === 'explore' ? (
          <>
            <div className="hint-box">
              <b>怎么玩</b>
              <span>先点一个键当根音，再点第二个键当冠音；面板会立刻读出度数、半音数、频率比。</span>
            </div>
            <div className="row wrap">
              <button type="button" className="btn ghost" disabled={root === null || top === null} onClick={() => root !== null && top !== null && playPair(root, top, 'up')}>上行</button>
              <button type="button" className="btn ghost" disabled={root === null || top === null} onClick={() => root !== null && top !== null && playPair(root, top, 'down')}>下行</button>
              <button type="button" className="btn ghost" disabled={root === null || top === null} onClick={() => root !== null && top !== null && playPair(root, top, 'block')}>同时</button>
              <button type="button" className="btn ghost" onClick={() => { setRoot(null); setTop(null); }}>清除</button>
            </div>
          </>
        ) : (
          <>
            <div className="quiz-score">
              <Stat k="答对" v={score} />
              <Stat k="连击" v={streak} sub={streak >= 3 ? '手感来了' : '连续答对会累积'} />
            </div>
            <div className="row">
              <button type="button" className="btn" onClick={newQuestion}>
                {q ? '再出一题' : '开始出题'}
              </button>
              {q && <button type="button" className="btn ghost" onClick={() => playPair(q.root, q.root + q.semis, 'block')}>重听</button>}
            </div>
            {q && (
              <div className="option-list">
                {q.options.map((s, i) => {
                  const def = intervalBySemis(s);
                  const state = phase === 'answered' ? (i === q.answer ? 'right' : i === picked ? 'wrong' : '') : '';
                  return (
                    <button key={i} type="button" className={`option ${state}`} onClick={() => answer(i)}>
                      <b>{def.name}</b>
                      <span>{def.short} · {s} 半音</span>
                    </button>
                  );
                })}
              </div>
            )}
            {phase === 'answered' && q && (
              <div className="feedback">
                {picked === q.answer ? '✓ 对了' : `✗ 正确答案是 ${intervalBySemis(q.semis).name}`}
                <span className="dim">{`（${pitchClassName(pcOf(q.root))} 起 ${q.semis} 半音）`}</span>
              </div>
            )}
          </>
        )}
        <Note>{api.content['intervals.training']}</Note>
      </Side>

      <Stage>
        <div className="hero-row">
          <div className="hero">
            <div className="hero-k">最近一次读数</div>
            <div className="hero-v big">{interval ? interval.name : '—'}</div>
            <div className="hero-formula">
              {root !== null && top !== null
                ? `${noteName(root)} → ${noteName(top)}${top < root ? '（下行）' : ''}`
                : '在钢琴上点两个键'}
            </div>
          </div>
          <div className="stat-row">
            <Stat k="半音数" v={semis ?? '—'} />
            <Stat k="频率比（纯律）" v={interval?.ratio ?? '—'} />
            <Stat k="音分" v={interval ? `${interval.cents} ¢` : '—'} />
            <Stat
              k="实际频率"
              v={root !== null && top !== null ? `${freqOf(root).toFixed(1)} / ${freqOf(top).toFixed(1)} Hz` : '—'}
            />
          </div>
        </div>

        <div className="interval-grid">
          {INTERVALS.map((i) => (
            <button
              key={i.semis}
              type="button"
              className={`iv-card ${interval?.semis === i.semis ? 'on' : ''} color-${i.color}`}
              onClick={() => {
                const base = root ?? 60;
                setRoot(base);
                setTop(base + i.semis);
                playPair(base, base + i.semis, 'up');
              }}
            >
              <b>{i.name}</b>
              <span>{i.short} · {i.semis} 半音</span>
              <em>{i.ratio}</em>
            </button>
          ))}
        </div>
        <p className="stage-desc">
          {interval ? `${interval.desc} 色彩：${interval.color === 'consonant' ? '协和' : interval.color === 'mild' ? '半协和 / 过渡' : '不协和 / 张力'}。` : '音程是旋律与和声的最小刻度：三度决定大小调，五度决定稳定，三全音决定张力。'}
        </p>
      </Stage>
    </Panel>
  );
}
