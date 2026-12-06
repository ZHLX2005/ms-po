// 悬浮控制条：可拖动、可收起成小胶囊、可整条隐藏的练习控制台。
//
// 以前它是页面底部的一张卡片，占掉一行高度；现在浮在谱面之上——
// 谱面与钢琴才能占满整屏，控制条不用时可以收成一颗小药丸，观察信息密度优先。
// 图标只用 lucide（已在依赖里），文字只留给 A / B 这种不认图标会出错的按钮。
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleOff,
  EyeOff,
  Gauge,
  GripVertical,
  Hand,
  Maximize2,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Rows3,
  SkipBack,
  Timer,
  X,
} from 'lucide-react';
import { measureIndexAt, measureRangeLabel, positionOf, type PracticeTimeline } from '../model';
import type { LoopMark, LoopRange } from '../loop';
import type { FollowMode, LoopMode, StaffView } from '../storage';

const POS_KEY = 'ms-po.practice.toolbarPos.v1';

const pct = (v: number, total: number) => `${Math.min(100, Math.max(0, (v / Math.max(total, 1e-6)) * 100))}%`;

function readPos(): { x: number; y: number } | null {
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as { x?: number; y?: number };
    if (typeof p.x === 'number' && typeof p.y === 'number') return { x: p.x, y: p.y };
  } catch {
    /* ignore */
  }
  return null;
}

function Track({ tl, pos, loop, loopA, loopB, loopMark, loopRange, phraseIndex, onSeek }: {
  tl: PracticeTimeline;
  pos: number;
  loop: LoopMode;
  loopA: number;
  loopB: number;
  loopMark: LoopMark;
  loopRange: LoopRange | null;
  phraseIndex: number;
  onSeek: (beat: number) => void;
}) {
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
  const region = loopRange ?? (loop === 'phrase' && phrase ? { a: phrase.start, b: phrase.end } : null);

  return (
    <div
      className="tb-track"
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
      onKeyDown={(e) => {
        // 进度轨是可聚焦的 slider：给键盘用户一条可用的操作路径（方向键微调、Home/End 到头）
        const stepBeats = Math.max(0.25, tl.totalBeats / 40);
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          onSeek(pos + (e.key === 'ArrowLeft' ? -stepBeats : stepBeats));
        } else if (e.key === 'Home' || e.key === 'End') {
          e.preventDefault();
          e.stopPropagation();
          onSeek(e.key === 'Home' ? 0 : tl.totalBeats);
        }
      }}
    >
      {tl.phrases.map((p) => (
        <span key={p.index} className={`tb-seg${p.index % 2 ? ' alt' : ''}`} style={{ left: pct(p.start, tl.totalBeats), width: pct(p.end - p.start, tl.totalBeats) }} />
      ))}
      {tl.measures.map((m) => (
        <i key={m.index} className="tb-tick" style={{ left: pct(m.start, tl.totalBeats) }} />
      ))}
      {region ? <span className="tb-loop" style={{ left: pct(region.a, tl.totalBeats), width: pct(region.b - region.a, tl.totalBeats) }} /> : null}
      {loop === 'ab' && loopMark === 'both' && loopB > loopA ? (
        <>
          <span className="tb-abmark a" style={{ left: pct(loopA, tl.totalBeats) }} title={`A · 第 ${measureIndexAt(tl, loopA) + 1} 小节`} />
          <span className="tb-abmark b" style={{ left: pct(loopB, tl.totalBeats) }} title={`B · 第 ${measureIndexAt(tl, loopB) + 1} 小节`} />
        </>
      ) : null}
      <span className="tb-fill" style={{ width: pct(pos, tl.totalBeats) }} />
      <span className="tb-knob" style={{ left: pct(pos, tl.totalBeats) }} />
    </div>
  );
}

type Props = {
  tl: PracticeTimeline;
  pos: number;
  playing: boolean;
  mode: FollowMode;
  loop: LoopMode;
  loopA: number;
  loopB: number;
  loopMark: LoopMark;
  rate: number;
  metronome: boolean;
  view: StaffView;
  hits: number;
  misses: number;
  loops: number;
  loopRange: LoopRange | null;
  collapsed: boolean;
  onPlayPause: () => void;
  onRestart: () => void;
  onStep: (delta: -1 | 1) => void;
  onSeek: (beat: number) => void;
  onMode: (m: FollowMode) => void;
  onLoop: (m: LoopMode) => void;
  onAnchor: (which: 'a' | 'b') => void;
  onClearAB: () => void;
  onRate: (r: number) => void;
  onMetronome: (v: boolean) => void;
  onView: (v: StaffView) => void;
  onCollapse: () => void;
  onHide: () => void;
  /** 指针进入 / 离开：进入时暂停「闲置自动收起」的计时 */
  onEngage: () => void;
  onIdle: () => void;
};

export default function FloatingTransport(p: Props) {
  const { tl, pos } = p;
  const at = positionOf(tl, pos);
  const bpm = Math.round(tl.bpm * p.rate);
  const loopTitle =
    p.loop === 'ab'
      ? p.loopMark === 'both'
        ? `A–B 循环：第 ${measureIndexAt(tl, p.loopA) + 1} → ${measureIndexAt(tl, p.loopB) + 1} 小节`
        : p.loopMark === 'a'
          ? 'A–B：已设 A，再按设 B'
          : p.loopMark === 'b'
            ? 'A–B：已设 B，再按设 A'
            : 'A–B：还没有设落点'
      : p.loop === 'phrase'
        ? '本句循环'
        : '不循环';

  // ---------- 拖动位置 ----------
  const [posXY, setPosXY] = useState<{ x: number; y: number } | null>(readPos);
  const [dockH, setDockH] = useState(190);
  const [scoreCenter, setScoreCenter] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef({ x: 0, y: 0, left: 0, top: 0 });

  // 默认贴在钢琴坞上方：谱面是多行时，底部这一条是最不挡视线的地方
  useEffect(() => {
    const dock = document.querySelector('.piano-dock');
    const score = document.querySelector('.practice-panel--score');
    if (!dock) return;
    const read = () => {
      setDockH(dock.getBoundingClientRect().height);
      if (score) {
        const r = score.getBoundingClientRect();
        setScoreCenter(r.left + r.width / 2);
      }
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(dock);
    if (score) ro.observe(score);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!dragging) return;
    const move = (e: PointerEvent) => {
      const el = boxRef.current;
      if (!el) return;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const x = Math.min(Math.max(6, drag.current.left + e.clientX - drag.current.x), Math.max(6, window.innerWidth - w - 6));
      const y = Math.min(Math.max(6, drag.current.top + e.clientY - drag.current.y), Math.max(6, window.innerHeight - h - 6));
      setPosXY({ x, y });
    };
    const up = () => setDragging(false);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    document.body.style.userSelect = 'none';
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      document.body.style.userSelect = '';
    };
  }, [dragging]);

  useEffect(() => {
    if (!dragging) return;
    try {
      if (posXY) localStorage.setItem(POS_KEY, JSON.stringify(posXY));
      else localStorage.removeItem(POS_KEY);
    } catch {
      /* ignore */
    }
  }, [dragging, posXY]);

  // 窗口变小 / 分辨率变化后，记住的坐标可能已经在屏幕外：夹回可视区。
  // （拖动过程中已经夹过，这里管的是「上次拖到右下角，这次用窄屏打开」）
  useEffect(() => {
    if (!posXY) return;
    const clamp = () => {
      const el = boxRef.current;
      if (!el) return;
      const x = Math.min(Math.max(6, posXY.x), Math.max(6, window.innerWidth - el.offsetWidth - 6));
      const y = Math.min(Math.max(6, posXY.y), Math.max(6, window.innerHeight - el.offsetHeight - 6));
      if (x !== posXY.x || y !== posXY.y) setPosXY({ x, y });
    };
    clamp();
    window.addEventListener('resize', clamp);
    return () => window.removeEventListener('resize', clamp);
  }, [posXY]);

  const startDrag = (e: ReactPointerEvent) => {
    const el = boxRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    drag.current = { x: e.clientX, y: e.clientY, left: r.left, top: r.top };
    setPosXY({ x: r.left, y: r.top });
    setDragging(true);
  };

  const style = posXY
    ? { left: posXY.x, top: posXY.y }
    : { left: scoreCenter ?? '50%', bottom: dockH + 16, transform: 'translateX(-50%)' };

  const iconBtn = 'tb-btn';

  if (p.collapsed) {
    return (
      <div
        className="tb tb--pill"
        ref={boxRef}
        style={style}
        data-testid="practice-toolbar"
        onPointerEnter={p.onEngage}
        onPointerLeave={p.onIdle}
        onFocusCapture={(e) => {
          // 只有键盘聚焦（:focus-visible）才暂停收起；鼠标点一下播放按钮不该让工具条赖着不走
          if ((e.target as HTMLElement).matches?.(':focus-visible')) p.onEngage();
        }}
        onBlurCapture={p.onIdle}
        onPointerUpCapture={(e) => {
          // 鼠标点完按钮就把焦点放掉：回到「闲置自动收胶囊」，也不给按钮留焦点环
          if (e.pointerType === 'mouse') (document.activeElement as HTMLElement | null)?.blur?.();
        }}
      >
        <button
          type="button"
          className={`${iconBtn} tb-play`}
          onClick={p.onPlayPause}
          title="播放 / 暂停（空格）"
          aria-label="播放或暂停"
        >
          {p.playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <span className="tb-pos-mini">
          第 <b>{at.measure + 1}</b> 小节
        </span>
        <span className={`tb-looptag${p.loop !== 'off' ? ' on' : ''}`} title={loopTitle}>
          {p.loop === 'ab' ? <Repeat1 size={13} /> : p.loop === 'phrase' ? <Repeat size={13} /> : <CircleOff size={13} />}
        </span>
        <button type="button" className={iconBtn} onClick={p.onCollapse} title="展开控制条" aria-label="展开控制条">
          <ChevronUp size={15} />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`tb${dragging ? ' tb--drag' : ''}`}
      ref={boxRef}
      style={style}
      data-testid="practice-toolbar"
      onPointerEnter={p.onEngage}
      onPointerLeave={p.onIdle}
      onFocusCapture={(e) => {
        if ((e.target as HTMLElement).matches?.(':focus-visible')) p.onEngage();
      }}
      onBlurCapture={p.onIdle}
      onPointerUpCapture={(e) => {
        if (e.pointerType === 'mouse') (document.activeElement as HTMLElement | null)?.blur?.();
      }}
    >
      <div
        className="tb-grip"
        onPointerDown={startDrag}
        onDoubleClick={() => {
          setPosXY(null);
          try {
            localStorage.removeItem(POS_KEY);
          } catch {
            /* ignore */
          }
        }}
        title="按住拖动控制条；双击回到默认位置"
        role="separator"
        aria-label="拖动控制条（双击复位）"
      >
        <GripVertical size={14} />
      </div>

      <div className="tb-body">
        <div className="tb-row">
          <span className="tb-pos">
            第 <b>{at.measure + 1}</b> 小节 · 第 <b>{at.beatInMeasure}</b> 拍
          </span>
          <span className="tb-sub" title={`${tl.phrases[at.phrase]?.name ?? ''} · 音 ${Math.max(0, at.event) + 1}/${tl.events.length}`}>
            {tl.phrases[at.phrase]?.name ?? '—'} · 音 {Math.max(0, at.event) + 1}/{tl.events.length} · ♩={bpm}
          </span>

          <span className="tb-sep" />
          <button type="button" className={iconBtn} onClick={p.onRestart} title="回到开头（Home）" aria-label="回到开头">
            <SkipBack size={15} />
          </button>
          <button type="button" className={iconBtn} onClick={() => p.onStep(-1)} title="上一个音（←）" aria-label="上一个音">
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className={`${iconBtn} tb-play${p.playing ? ' on' : ''}`}
            onClick={p.onPlayPause}
            title="播放 / 暂停（空格）"
            aria-label="播放或暂停"
          >
            {p.playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button type="button" className={iconBtn} onClick={() => p.onStep(1)} title="下一个音（→）" aria-label="下一个音">
            <ChevronRight size={16} />
          </button>

          <span className="tb-sep" />
          <div className="tb-seg-ctl" role="group" aria-label="练习模式">
            <button type="button" className={`${iconBtn}${p.mode === 'listen' ? ' on' : ''}`} onClick={() => p.onMode('listen')} title="示范：按速度自动播放" aria-label="示范模式">
              <Music size={15} />
            </button>
            <button type="button" className={`${iconBtn}${p.mode === 'follow' ? ' on' : ''}`} onClick={() => p.onMode('follow')} title="跟手：弹对了才往下走" aria-label="跟手模式">
              <Hand size={15} />
            </button>
          </div>

          <span className="tb-sep" />
          <button
            type="button"
            className={`${iconBtn}${p.loop !== 'off' ? ' on' : ''}`}
            onClick={() => p.onLoop(p.loop === 'off' ? 'phrase' : p.loop === 'phrase' ? 'ab' : 'off')}
            title={`${loopTitle}（L 切换）`}
            aria-label={loopTitle}
          >
            {p.loop === 'off' ? <CircleOff size={15} /> : p.loop === 'phrase' ? <Repeat size={15} /> : <Repeat1 size={15} />}
          </button>
          {p.loop === 'ab' ? (
            <div className="tb-ab" role="group" aria-label="A-B 循环落点">
              <button type="button" className={`tb-abbtn${p.loopMark === 'a' || p.loopMark === 'both' ? ' on' : ''}`} onClick={() => p.onAnchor('a')} title="把当前位置记为 A（循环起点）[ 键">
                A
              </button>
              <button type="button" className={`tb-abbtn${p.loopMark === 'b' || p.loopMark === 'both' ? ' on' : ''}`} onClick={() => p.onAnchor('b')} title="把当前位置记为 B（循环终点）] 键">
                B
              </button>
              {p.loopMark !== 'none' ? (
                <button type="button" className="tb-abbtn x" onClick={p.onClearAB} title="清除 A/B，回到不循环" aria-label="清除 A/B">
                  <X size={12} />
                </button>
              ) : null}
            </div>
          ) : null}
          {p.mode === 'follow' ? (
            <span className="tb-stats" title="跟手判对 / 判错">
              对 <b>{p.hits}</b> · 错 <b>{p.misses}</b>
              {p.loops ? ` · 循环 ${p.loops}` : ''}
            </span>
          ) : null}

          <span className="tb-sep" />
          <label className="tb-rate" title="播放速度（练习时可降到 50%）">
            <Gauge size={14} />
            <input type="range" min={0.5} max={1.5} step={0.05} value={p.rate} onChange={(e) => p.onRate(Number(e.target.value))} aria-label="速度" />
            <span>{Math.round(p.rate * 100)}%</span>
          </label>
          <button
            type="button"
            className={`${iconBtn}${p.metronome ? ' on' : ''}`}
            onClick={() => p.onMetronome(!p.metronome)}
            title="节拍器"
            aria-pressed={p.metronome}
            aria-label="节拍器"
          >
            <Timer size={15} />
          </button>

          <span className="tb-sep" />
          <div className="tb-seg-ctl" role="group" aria-label="显示模式">
            <button type="button" className={`${iconBtn}${p.view === 'fit' ? ' on' : ''}`} onClick={() => p.onView('fit')} title="整谱：按宽度铺满，谱太长时纵向滚动（O 切换）" aria-label="整谱视图">
              <Maximize2 size={15} />
            </button>
            <button type="button" className={`${iconBtn}${p.view === 'line' ? ' on' : ''}`} onClick={() => p.onView('line')} title="单行：只放大当前行（O 切换）" aria-label="单行视图">
              <Rows3 size={15} />
            </button>
          </div>

          <button type="button" className={`${iconBtn} tb-quiet`} onClick={p.onHide} title="隐藏控制条（T 键再叫出来）" aria-label="隐藏控制条">
            <EyeOff size={14} />
          </button>
          <button type="button" className={`${iconBtn} tb-quiet`} onClick={p.onCollapse} title="收起成小胶囊" aria-label="收起控制条">
            <ChevronDown size={15} />
          </button>
        </div>

        <div className="tb-trackrow">
          <Track
            tl={tl}
            pos={pos}
            loop={p.loop}
            loopA={p.loopA}
            loopB={p.loopB}
            loopMark={p.loopMark}
            loopRange={p.loopRange}
            phraseIndex={at.phrase}
            onSeek={p.onSeek}
          />
          <span className="tb-hint" title="空格 播放/暂停 · ←→ 逐音 · [ ] 设 A/B · L 循环 · O 显示模式 · T 工具栏">
            {p.loop === 'ab' && p.loopMark !== 'both' ? (
              <em>{p.loopMark === 'a' ? '已设 A · 再按 B' : p.loopMark === 'b' ? '已设 B · 再按 A' : '按 A / B 设落点'}</em>
            ) : p.loop !== 'off' && p.loopRange ? (
              <em>
                循环 {measureRangeLabel(tl, p.loopRange.a, p.loopRange.b)}
              </em>
            ) : (
              <em>点击谱面任意位置跳转（O 显示模式 · T 工具栏）</em>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}