// 练习控制条：位置读数 + 可拖动进度条（含分句 / 循环区间）+ 播放 / 跟手 / 循环 / 速度。
// 「在任意位置之间反复练」靠这条：进度条可拖、分句可点、A–B 可设、循环可开。
import { useRef } from 'react';
import type { LoopMode, FollowMode } from '../storage';
import { positionOf, measureIndexAt, type PracticeTimeline } from '../model';

type Props = {
  tl: PracticeTimeline;
  pos: number;
  playing: boolean;
  mode: FollowMode;
  loop: LoopMode;
  loopA: number;
  loopB: number;
  rate: number;
  metronome: boolean;
  hits: number;
  misses: number;
  onPlayPause: () => void;
  onRestart: () => void;
  onStep: (delta: -1 | 1) => void;
  onSeek: (beat: number) => void;
  onMode: (m: FollowMode) => void;
  onLoop: (m: LoopMode) => void;
  onSetA: () => void;
  onSetB: () => void;
  onClearAB: () => void;
  onRate: (r: number) => void;
  onMetronome: (v: boolean) => void;
  onPhrase: (index: number) => void;
};

const pct = (v: number, total: number) => `${Math.min(100, Math.max(0, (v / Math.max(total, 1e-6)) * 100))}%`;

function Track({ tl, pos, loop, loopA, loopB, phraseIndex, onSeek }: { tl: PracticeTimeline; pos: number; loop: LoopMode; loopA: number; loopB: number; phraseIndex: number; onSeek: (beat: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const seekAt = (clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (clientX - r.left) / Math.max(1, r.width)));
    onSeek(t * tl.totalBeats);
  };
  const phrase = tl.phrases[phraseIndex];
  const region = loop === 'ab' && loopB > loopA ? { a: loopA, b: loopB } : loop === 'phrase' && phrase ? { a: phrase.start, b: phrase.end } : null;
  return (
    <div
      className="pp-track"
      ref={ref}
      role="slider"
      aria-label="练习进度"
      aria-valuemin={0}
      aria-valuemax={Math.round(tl.totalBeats)}
      aria-valuenow={Math.round(pos)}
      tabIndex={0}
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        seekAt(e.clientX);
      }}
      onPointerMove={(e) => dragging.current && seekAt(e.clientX)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      {tl.phrases.map((p) => (
        <span key={p.index} className={`pp-seg${p.index % 2 ? ' alt' : ''}`} style={{ left: pct(p.start, tl.totalBeats), width: pct(p.end - p.start, tl.totalBeats) }} />
      ))}
      {tl.measures.map((m) => (
        <i key={m.index} className="pp-tick" style={{ left: pct(m.start, tl.totalBeats) }} />
      ))}
      {region ? <span className="pp-loop" style={{ left: pct(region.a, tl.totalBeats), width: pct(region.b - region.a, tl.totalBeats) }} /> : null}
      {/* A / B 两个落点要看得见：只有紫色区间时，看不出起点和终点分别在哪 */}
      {loop === 'ab' && loopB > loopA ? (
        <>
          <span className="pp-abmark a" style={{ left: pct(loopA, tl.totalBeats) }} title={`A · 第 ${measureIndexAt(tl, loopA) + 1} 小节`} />
          <span className="pp-abmark b" style={{ left: pct(loopB, tl.totalBeats) }} title={`B · 第 ${measureIndexAt(tl, loopB) + 1} 小节`} />
        </>
      ) : null}
      <span className="pp-fill" style={{ width: pct(pos, tl.totalBeats) }} />
      <span className="pp-knob" style={{ left: pct(pos, tl.totalBeats) }} />
    </div>
  );
}

export default function PracticeTransport(p: Props) {
  const { tl, pos } = p;
  const at = positionOf(tl, pos);
  const bpm = Math.round(tl.bpm * p.rate);
  return (
    <div className="pp-bar">
      <div className="pp-read">
        <span className="pp-pos">
          第 <b>{at.measure + 1}</b> 小节 · 第 <b>{at.beatInMeasure}</b> 拍
        </span>
        <span className="pp-dim">
          {tl.phrases[at.phrase]?.name ?? '—'} · 音 {Math.max(0, at.event) + 1}/{tl.events.length}
        </span>
        <span className="pp-dim">♩ = {bpm}</span>
        {p.mode === 'follow' ? (
          <span className="pp-stats">
            对 <b>{p.hits}</b> · 错 <b>{p.misses}</b>
          </span>
        ) : null}
        <span className="pp-keys">
          <kbd>空格</kbd> 播放/暂停 <kbd>←</kbd> <kbd>→</kbd> 逐音 <kbd>[</kbd> <kbd>]</kbd> 设 A/B <kbd>L</kbd> 循环
        </span>
      </div>

      <Track tl={tl} pos={pos} loop={p.loop} loopA={p.loopA} loopB={p.loopB} phraseIndex={at.phrase} onSeek={p.onSeek} />

      <div className="pp-row">
        <div className="pp-phrases">
          {tl.phrases.map((ph) => (
            <button key={ph.index} type="button" className={`pp-chip${ph.index === at.phrase ? ' on' : ''}`} onClick={() => p.onPhrase(ph.index)}>
              {ph.name}
            </button>
          ))}
        </div>

        <div className="pp-ctrl">
        <button type="button" className="pp-btn" onClick={p.onRestart} title="回到开头（Home）">
          ⏮ 开头
        </button>
        <button type="button" className="pp-btn" onClick={() => p.onStep(-1)} title="上一个音（←）">
          ◀ 上一音
        </button>
        <button type="button" className={`pp-btn primary${p.playing ? ' on' : ''}`} onClick={p.onPlayPause} title="播放 / 暂停（空格）">
          {p.playing ? '⏸ 暂停' : '▶ 播放'}
        </button>
        <button type="button" className="pp-btn" onClick={() => p.onStep(1)} title="下一个音（→）">
          下一音 ▶
        </button>

        <span className="pp-sep" />
        <div className="pp-seg-ctl" role="group" aria-label="练习模式">
          <button type="button" className={`pp-btn${p.mode === 'listen' ? ' on' : ''}`} onClick={() => p.onMode('listen')} title="示范：按速度自动播放">
            示范
          </button>
          <button type="button" className={`pp-btn${p.mode === 'follow' ? ' on' : ''}`} onClick={() => p.onMode('follow')} title="跟手：弹对了才往下走">
            跟手
          </button>
        </div>

        <span className="pp-sep" />
        <div className="pp-seg-ctl" role="group" aria-label="循环">
          <button type="button" className={`pp-btn${p.loop === 'off' ? ' on' : ''}`} onClick={() => p.onLoop('off')}>
            不循环
          </button>
          <button type="button" className={`pp-btn${p.loop === 'phrase' ? ' on' : ''}`} onClick={() => p.onLoop('phrase')} title="弹到句尾回到句首">
            本句循环
          </button>
          <button type="button" className={`pp-btn${p.loop === 'ab' ? ' on' : ''}`} onClick={() => p.onLoop('ab')} title="在 A 与 B 之间反复">
            A–B
          </button>
        </div>
        {p.loop === 'ab' ? (
          <span className="pp-ab">
            <button type="button" className="pp-btn mini" onClick={p.onSetA} title="把当前位置记为 A（循环起点）">
              设 A
            </button>
            <button type="button" className="pp-btn mini" onClick={p.onSetB} title="把当前位置记为 B（循环终点，须在 A 之后）">
              设 B
            </button>
            <button type="button" className="pp-btn mini" onClick={p.onClearAB} title="清掉 A/B 区间，回到不循环">
              清除
            </button>
          </span>
        ) : null}
        {p.loop === 'ab' ? (
          <span className="pp-abinfo">
            {p.loopB > p.loopA ? (
              <>
                循环 第 <b>{measureIndexAt(tl, p.loopA) + 1}</b> 小节 → 第 <b>{measureIndexAt(tl, p.loopB) + 1}</b> 小节
              </>
            ) : (
              'A / B 还没设好：先在起点按「设 A」，再到终点按「设 B」'
            )}
          </span>
        ) : null}

        <span className="pp-sep" />
        <label className="pp-rate">
          <span>速度 {Math.round(p.rate * 100)}%</span>
          <input type="range" min={0.5} max={1.5} step={0.05} value={p.rate} onChange={(e) => p.onRate(Number(e.target.value))} />
        </label>
        <label className="pp-check">
          <input type="checkbox" checked={p.metronome} onChange={(e) => p.onMetronome(e.target.checked)} />
          节拍器
        </label>
        </div>
      </div>
    </div>
  );
}
