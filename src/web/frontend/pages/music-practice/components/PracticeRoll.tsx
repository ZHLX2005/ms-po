// 下落音符：把「接下来要弹的音」按琴键位置画在钢琴正上方，与真实琴键一一对齐。
// 通过 portal 挂进 PianoDock 的 #piano-overlay-slot——位置由 KEY_GEOMETRY 决定，
// 所以和下面的 88 键永远对得上，不受页面内边距影响。
// 竖向比例跟着轨道高度走：拽线把轨道拉高，音符跟着放大，窗口始终是「前方 5 拍」。
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { keyRectPct } from '../../../components/piano';
import type { PracticeTimeline } from '../model';

const SLOT_ID = 'piano-overlay-slot';
const PX_PER_BEAT = 26;
const PX_MIN = 12;
const PX_MAX = 46;
const WINDOW_BEFORE = 0.6;
const WINDOW_AFTER = 5;

export function OverlaySlot({ children }: { children: ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setHost(document.getElementById(SLOT_ID));
  }, []);
  return host ? createPortal(children, host) : null;
}

export default function PracticeRoll({ tl, pos, currentEvent }: { tl: PracticeTimeline; pos: number; currentEvent: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [laneH, setLaneH] = useState(0);

  // 轨道高度由 PianoDock 的拽线决定，这里只负责读回来换算成每拍多少像素
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => setLaneH(el.clientHeight);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const px = laneH > 0 ? Math.min(PX_MAX, Math.max(PX_MIN, laneH / WINDOW_AFTER)) : PX_PER_BEAT;

  const bars: ReactNode[] = [];
  for (const e of tl.events) {
    const d = e.beat - pos;
    if (d > WINDOW_AFTER) continue;
    for (const p of e.pitches) {
      // 延音线的后半段不另起一条：它已经并进起点的时值里（tiedLen），瀑布上就是一根长条
      if (p.held) continue;
      // 每个音按自己的时值画：双手谱里同一拍的左右手时值可以不同
      const len = p.tiedLen ?? p.len;
      if (d + len < -WINDOW_BEFORE) continue;
      const r = keyRectPct(p.midi);
      if (!r) continue;
      const h = Math.max(7, len * px - 2);
      bars.push(
        <span
          key={`${e.index}-${p.midi}`}
          className={`pr-bar hand-${p.hand}${e.index === currentEvent ? ' on' : ''}`}
          style={{ left: `${r.left}%`, width: `${r.width}%`, bottom: `${d * px}px`, height: `${h}px` }}
        >
          {p.finger && h >= 12 ? <i>{p.finger}</i> : null}
        </span>,
      );
    }
  }
  return (
    <div className="pr-roll" ref={box} aria-hidden>
      {bars}
      <span className="pr-hit" />
    </div>
  );
}
