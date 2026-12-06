// 练习谱的五线谱：整首多行排版 + 当前位置游标 + **点谱面任意位置跳转**。
//
// 与问答页的 StaffSVG 的区别：那边一次只画一行、几个槽位（讲一个概念）；
// 这里要画整首曲子（几十小节、多行），并且要能「看出弹到哪」——所以重写了一份排版：
// 每行按宽度排 4–8 小节、小节内按拍定位、游标按拍连续移动。坐标换算仍复用 components/theory/staff。
// 双手谱（clef: 'grand'）画成大谱表：上行高音谱表放右手、下行低音谱表放左手，
// 连谱号 + 行首竖线把两行绑成一行；八分 / 十六分按拍连梁，延音线、力度记号按数据画。
//
// 交互只有一条：**谱面上任何一处都能点**。横向按小节盒换算成拍，不需要压在符头上；
// 按住拖动就是连续拖动游标（scrub），和真实谱面编辑器的习惯一致。
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { keySigSteps } from '../../../components/theory/staff';
import { measureIndexAt, phraseIndexAt, tieTarget, type PracticeTimeline } from '../model';
import type { LoopRange } from '../loop';
import type { StaffView } from '../storage';
import {
  INSET,
  LINE_GAP,
  RIGHT_PAD,
  STAFF_TOP,
  beamGroups,
  bottomLineY,
  buildLayout,
  clefOfStaff,
  collectGlyphs,
  cursorX,
  hitTestStaff,
  hitTestSystem,
  topLineY,
  yOfStep,
  type BeamGroup,
  type Glyph,
  type Layout,
  type SystemBox,
} from '../staffLayout';
import { Beam, NoteGlyph, RestGlyph, Tie, pitchY, stemDownOf } from './staffParts';
import { FClefPath } from './clefGlyph';

function ClefHead({ tl, layout, sysTop, staff, first }: { tl: PracticeTimeline; layout: Layout; sysTop: number; staff: number; first: boolean }) {
  const clef = clefOfStaff(tl, staff);
  const sig = tl.key.keySig;
  const steps = sig ? keySigSteps(clef, sig) : [];
  return (
    <g>
      {/* 高音谱号：G clef 的圈心在第二线（step 2），字形的基线正好落在这条线上。
          低音谱号：F clef 的两个点必须夹住第四线（step 6）——字符字形做不到这件事，
          所以用 path 手绘（见 clefGlyph.tsx），锚点就是第四线本身。 */}
      {clef === 'treble' ? (
        <text className="ps-clef" x={layout.left - 2} y={yOfStep(sysTop, staff, 2)}>
          𝄞
        </text>
      ) : (
        <FClefPath x={layout.left - 2} y={yOfStep(sysTop, staff, 6)} u={LINE_GAP} />
      )}
      {steps.map((s, i) => (
        <text key={i} className="ps-keysig" x={layout.left + 40 + i * 11} y={yOfStep(sysTop, staff, s) + 6}>
          {sig!.type === 'sharp' ? '♯' : '♭'}
        </text>
      ))}
      {first && tl.timeSig ? (
        <g className="ps-timesig">
          <text x={layout.tsX} y={topLineY(sysTop, staff) + 19}>
            {tl.timeSig[0]}
          </text>
          <text x={layout.tsX} y={topLineY(sysTop, staff) + 19 + 2 * LINE_GAP}>
            {tl.timeSig[1]}
          </text>
        </g>
      ) : null}
    </g>
  );
}

/** 大谱表的连谱号：一条把上下两行括起来的花括号。 */
function bracePath(left: number, yTop: number, yBottom: number): string {
  const mid = (yTop + yBottom) / 2;
  return `M ${left - 4} ${yTop} C ${left - 13} ${yTop + 10}, ${left - 13} ${mid - 12}, ${left - 7} ${mid} C ${left - 13} ${mid + 12}, ${left - 13} ${yBottom - 10}, ${left - 4} ${yBottom}`;
}

/** 一个小节盒里的拍位置 → x。循环底色 / A–B 标记都靠它对齐。 */
function beatX(box: { x: number; w: number; start: number; beats: number }, beat: number): number {
  const t = Math.min(1, Math.max(0, (beat - box.start) / box.beats));
  return box.x + INSET + t * (box.w - INSET * 2);
}

type GlyphLayerProps = {
  tl: PracticeTimeline;
  sys: SystemBox;
  glyphs: Glyph[];
  beams: BeamGroup[];
  beamed: Map<Glyph, boolean>;
  currentEvent: number;
};

/**
 * 静态音符层：符头 / 休止符 / 连梁 / 延音线。
 * 只随「换行、换当前音」重渲染——播放时 pos 每帧推进，但当前音只在跨过音符时才变，
 * 这一层用 memo 挡住每帧的重复协调，长谱才不至于掉帧。
 */
const GlyphLayer = memo(function GlyphLayer({ tl, sys, glyphs, beams, beamed, currentEvent }: GlyphLayerProps) {
  return (
    <g>
      {glyphs.map((g) => {
        const key = `${g.slot.e.index}-${g.item.hand}-${g.staff}`;
        const on = g.slot.e.index === currentEvent;
        if (g.item.rest) {
          return <RestGlyph key={key} g={g} sysTop={sys.top} on={on} />;
        }
        const group = beamed.get(g);
        return <NoteGlyph key={key} g={g} sysTop={sys.top} on={on} beamed={group !== undefined} stemDown={group ?? stemDownOf(g)} />;
      })}

      {beams.map((b, i) => (
        <Beam key={i} group={b} sysTop={sys.top} on={b.glyphs.some((g) => g.slot.e.index === currentEvent)} />
      ))}

      {glyphs.flatMap((g) =>
        g.item.pitches
          .filter((p) => p.tie)
          .map((p) => {
            const down = beamed.get(g) ?? stemDownOf(g);
            const y = pitchY(g, sys.top, p.step) + (down ? -7 : 7);
            const target = tieTarget(tl, g.slot.e.index, p.midi, g.item.hand);
            const to = target ? sys.slots.find((s) => s.e.index === target.eventIndex) : undefined;
            return <Tie key={`tie-${g.slot.e.index}-${p.midi}`} x1={g.x + 7} x2={to ? to.x - 7 : g.x + 28} y={y} dir={down ? -1 : 1} />;
          }),
      )}
    </g>
  );
});

type Props = {
  tl: PracticeTimeline;
  pos: number;
  currentEvent: number;
  /** 当前循环区间（分句循环时跟着当前句走） */
  loopRange: LoopRange | null;
  /** A–B 模式的落标；只设了一个点时另一个为 null（也要标出来，否则不知道自己设过没有） */
  ab: { a: number | null; b: number | null } | null;
  view: StaffView;
  onSeek: (beat: number) => void;
};

export default function PracticeStaff({ tl, pos, currentEvent, loopRange, ab, view, onSeek }: Props) {
  // 1 SVG 单位 ≈ 1 CSS px：宽屏只多排几小节，不把音符放大。
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [hover, setHover] = useState<{ system: number; beat: number } | null>(null);
  const dragging = useRef(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const read = () => setBox({ w: wrap.clientWidth, h: wrap.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  const width = box.w;

  // 单行模式用更窄的排版宽度（≈ 2/3 屏宽）：一行只排 3–4 小节，再放大到整行，
  // 这样音符真的变大；否则「放大」只是把整首缩到一屏里取中间那段，看不出区别。
  const layout = useMemo(
    () =>
      buildLayout(tl, {
        width: view === 'line' ? Math.max(460, Math.round(width * 0.66)) : Math.max(560, width - 32),
        // 单行模式固定 3 小节一行：同样的屏宽下小节才真的变大；
        // 否则仍按至少 4 小节排，只是把另一行藏掉，符头反而更小。
        perSystem: view === 'line' ? 3 : undefined,
      }),
    [tl, width, view],
  );
  const curMeasure = measureIndexAt(tl, pos);
  const curPhrase = phraseIndexAt(tl, pos);
  const cursor = cursorX(layout, tl, pos);
  const phraseStart = useMemo(() => new Map(tl.phrases.map((p) => [p.from, p])), [tl]);

  // 单行模式：只裁出「现在这一行」，纵向放大到占满谱面区
  const focus = view === 'line' ? layout.systems.find((s) => s.boxes.some((b) => b.index === curMeasure)) ?? layout.systems[0] : null;
  // 静态谱面层（符头 / 连梁 / 延音线）只随排版与当前音符变化；
  // 播放时 pos 每帧都变，不能让它带着整张谱重算。
  const drawn = useMemo(
    () =>
      (focus ? [focus] : layout.systems).map((sys) => {
        const glyphs = collectGlyphs(sys, tl, layout.staves);
        const beams = beamGroups(glyphs);
        const beamed = new Map<Glyph, boolean>();
        for (const b of beams) for (const g of b.glyphs) beamed.set(g, b.stemDown);
        return { sys, glyphs, beams, beamed };
      }),
    [layout, tl, focus],
  );
  const viewBox = focus
    ? `0 ${focus.top - 6} ${layout.width} ${layout.sysH + 12}`
    : `0 0 ${layout.width} ${layout.height}`;

  // 整谱模式：能按宽度铺满又放得下就整首缩进一屏；谱子太长（几十小节）时不硬缩成蚂蚁，
  // 改成「按宽度铺满 + 纵向滚动」，读谱优先。
  const drawW = Math.max(1, width - 32);
  const naturalH = (drawW / layout.width) * layout.height;
  // 只超一点点就先缩下去（缩 5% 仍比滚动好读）；要缩超过 20% 才改成滚动。
  const fitScale = box.h > 0 ? (box.h - 18) / Math.max(1, naturalH) : 1;
  const scroll = view === 'fit' && box.h > 0 && naturalH > box.h - 18 && fitScale < 0.8;

  // 滚动模式下把当前行滚进视野（只在换行时动，不跟每一拍抢滚动条）
  const sysIndex = layout.systems.findIndex((s) => s.boxes.some((b) => b.index === curMeasure));
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || !scroll) return;
    const sys = layout.systems[sysIndex];
    if (!sys) return;
    const k = drawW / layout.width;
    const top = sys.top * k;
    const bottom = (sys.top + layout.sysH) * k;
    if (top < wrap.scrollTop) wrap.scrollTop = Math.max(0, top - 10);
    else if (bottom > wrap.scrollTop + wrap.clientHeight) wrap.scrollTop = bottom - wrap.clientHeight + 10;
  }, [sysIndex, layout, scroll, drawW]);

  /** 屏幕坐标 → SVG 用户坐标（缩放 / 裁切都靠 CTM 反解，别手算比例）。 */
  const point = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(m.inverse());
  };

  const hit = (e: React.PointerEvent) => {
    const p = point(e);
    if (!p) return null;
    if (focus) return hitTestSystem(focus, p.x);
    return hitTestStaff(layout, p.x, p.y);
  };

  const seekAt = (e: React.PointerEvent) => {
    const h = hit(e);
    if (h) onSeek(h.beat);
  };

  return (
    <div
      className={`ps-wrap ps-wrap--${view}${scroll ? ' ps-wrap--scroll' : ''}`}
      ref={wrapRef}
      title="点击或按住拖动谱面任意位置，跳到对应的音符"
    >
      <svg
        className="ps-svg"
        ref={svgRef}
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        style={scroll ? { height: 'auto' } : undefined}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          seekAt(e);
        }}
        onPointerMove={(e) => {
          const h = hit(e);
          // 引导线按拍位置去重：每个 pointermove 都 setState 会让整张谱重渲染，大谱子会卡
          setHover((prev) => {
            if (!h) return prev === null ? prev : null;
            if (prev && prev.system === h.system && Math.abs(prev.beat - h.beat) < 0.02) return prev;
            return { system: h.system, beat: h.beat };
          });
          if (dragging.current) seekAt(e);
        }}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        onPointerLeave={() => setHover(null)}
        role="application"
        aria-label="谱面：点击任意位置跳转"
      >
        {drawn.map(({ sys, glyphs, beams, beamed }) => {
          const yTop = topLineY(sys.top, 0);
          const yBottom = bottomLineY(sys.top, layout.staves - 1);
          const x0 = layout.left;
          const x1 = layout.width - RIGHT_PAD + 8;
          return (
            <g key={sys.index}>
              {/* 当前小节的底色必须先画：SVG 按书写顺序叠放，画在谱线后面就会把五线谱盖掉。 */}
              {sys.boxes.map((box) =>
                box.index === curMeasure ? (
                  <rect key={`band-${box.index}`} className="ps-band" x={box.x} y={sys.top + STAFF_TOP - 16} width={box.w} height={yBottom - yTop + 32} rx={6} />
                ) : null,
              )}
              {/* 循环区间：铺在谱线下面的一条极淡色带。A–B 与分句循环共用。 */}
              {loopRange
                ? sys.boxes.map((box) => {
                    const from = Math.max(box.start, loopRange.a);
                    const to = Math.min(box.start + box.beats, loopRange.b);
                    if (to - from <= 1e-6) return null;
                    return (
                      <rect
                        key={`loop-${box.index}`}
                        className="ps-loopband"
                        x={beatX(box, from)}
                        width={Math.max(1, beatX(box, to) - beatX(box, from))}
                        y={sys.top + STAFF_TOP - 13}
                        height={yBottom - yTop + 26}
                        rx={4}
                      />
                    );
                  })
                : null}

              {Array.from({ length: layout.staves }, (_, staff) => (
                <g key={staff}>
                  {[0, 1, 2, 3, 4].map((i) => {
                    const y = topLineY(sys.top, staff) + i * LINE_GAP;
                    return <line key={i} className="ps-line" x1={x0} x2={x1} y1={y} y2={y} />;
                  })}
                  {/* 拍号只画在上行（高音谱表）：大谱表的下行不再重复一份 */}
                  <ClefHead tl={tl} layout={layout} sysTop={sys.top} staff={staff} first={sys.index === 0 && staff === 0} />
                </g>
              ))}
              <line className="ps-bar" x1={x0} x2={x0} y1={yTop} y2={yBottom} />
              {layout.staves === 2 ? <path className="ps-brace" d={bracePath(x0, yTop, yBottom)} /> : null}

              {sys.boxes.map((box) => (
                <g key={box.index}>
                  <line className="ps-bar" x1={box.x + box.w} x2={box.x + box.w} y1={yTop} y2={yBottom} />
                  {phraseStart.has(box.index) ? (
                    <text className={`ps-phrase${phraseStart.get(box.index)!.index === curPhrase ? ' on' : ''}`} x={box.x + 4} y={sys.top + 18}>
                      {phraseStart.get(box.index)!.name}
                    </text>
                  ) : null}
                  {(tl.measures[box.index]?.marks ?? []).map((m, i) => (
                    <text key={i} className="ps-mark" x={box.x + 12 + i * 34} y={yBottom + 24}>
                      {m}
                    </text>
                  ))}
                  {/* A / B 落标：区间两端的竖线 + 字母，翻谱面时一眼看出在哪起止 */}
                  {ab
                    ? (
                        [
                          { key: 'a', beat: ab.a, label: 'A' },
                          { key: 'b', beat: ab.b, label: 'B' },
                        ] as const
                      ).map((m) =>
                        m.beat !== null &&
                        m.beat >= box.start - 1e-6 &&
                        (m.beat < box.start + box.beats - 1e-6 ||
                          (box.index === sys.boxes[sys.boxes.length - 1]!.index && m.beat <= box.start + box.beats + 1e-6)) ? (
                          <g key={`ab-${m.key}`} className={`ps-abmark ${m.key}`}>
                            <line x1={beatX(box, m.beat)} x2={beatX(box, m.beat)} y1={sys.top + STAFF_TOP - 12} y2={yBottom + 10} />
                            <text x={beatX(box, m.beat) + 3} y={sys.top + STAFF_TOP - 14}>
                              {m.label}
                            </text>
                          </g>
                        ) : null,
                      )
                    : null}
                </g>
              ))}
              {sys.boxes[0] ? (
                <text className="ps-mnum" x={layout.width - RIGHT_PAD + 10} y={sys.top + 18}>
                  {sys.boxes[0].index + 1}
                </text>
              ) : null}

              <GlyphLayer tl={tl} sys={sys} glyphs={glyphs} beams={beams} beamed={beamed} currentEvent={currentEvent} />

              {/* 悬浮引导线：点下去之前先看到会落在哪 */}
              {hover && hover.system === sys.index ? (
                (() => {
                  const hb = sys.boxes.find((b) => hover.beat >= b.start - 1e-6 && hover.beat <= b.start + b.beats + 1e-6) ?? sys.boxes[0]!;
                  const hx = beatX(hb, hover.beat);
                  return <line className="ps-guide" x1={hx} x2={hx} y1={sys.top + STAFF_TOP - 10} y2={yBottom + 8} />;
                })()
              ) : null}

              {cursor && cursor.sys.index === sys.index ? (
                <g className="ps-cursor">
                  <line x1={cursor.x} x2={cursor.x} y1={sys.top + STAFF_TOP - 14} y2={yBottom + 14} />
                  <path d={`M ${cursor.x - 6} ${sys.top + STAFF_TOP - 20} h 12 l -6 8 z`} />
                </g>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}