// 练习谱的五线谱：整首多行排版 + 当前位置游标 + 点音符跳转。
//
// 与问答页的 StaffSVG 的区别：那边一次只画一行、几个槽位（讲一个概念）；
// 这里要画整首曲子（几十小节、多行），并且要能「看出弹到哪」——所以重写了一份排版：
// 每行按卡片宽度排 4–8 小节、小节内按拍定位、游标按拍连续移动。坐标换算仍复用 components/theory/staff。
// 双手谱（clef: 'grand'）画成大谱表：上行高音谱表放右手、下行低音谱表放左手，
// 连谱号 + 行首竖线把两行绑成一行；八分 / 十六分按拍连梁，延音线、力度记号按数据画。
import { useEffect, useMemo, useRef, useState } from 'react';
import { keySigSteps } from '../../../components/theory/staff';
import { measureIndexAt, phraseIndexAt, tieTarget, type PracticeTimeline } from '../model';
import {
  LINE_GAP,
  RIGHT_PAD,
  STAFF_TOP,
  beamGroups,
  bottomLineY,
  buildLayout,
  clefOfStaff,
  collectGlyphs,
  cursorX,
  topLineY,
  yOfStep,
  type Glyph,
  type Layout,
} from '../staffLayout';
import { Beam, NoteGlyph, RestGlyph, Tie, pitchY, stemDownOf } from './staffParts';
import { FClefPath } from './clefGlyph';

/** 谱面缩到 62% 还放不下就不硬缩了，交给卡片自己滚。 */
const MIN_FIT_SCALE = 0.62;
const WRAP_PAD = 24;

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

export default function PracticeStaff({ tl, pos, currentEvent, onSeek }: { tl: PracticeTimeline; pos: number; currentEvent: number; onSeek: (eventIndex: number) => void }) {
  // 卡片实际多宽就排多宽：1 SVG 单位 ≈ 1 CSS px，宽屏只会多排几小节，不会把音符放大。
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const read = () => setBox({ w: wrap.clientWidth, h: wrap.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  const width = box.w > 360 ? box.w - WRAP_PAD : 0;
  const layout = useMemo(() => buildLayout(tl, width ? { width } : undefined), [tl, width]);
  const curMeasure = measureIndexAt(tl, pos);
  const curPhrase = phraseIndexAt(tl, pos);
  const cursor = cursorX(layout, tl, pos);
  const phraseStart = useMemo(() => new Map(tl.phrases.map((p) => [p.from, p])), [tl]);
  // 整首放得下就等比缩进卡片里（一眼看全）；缩到 62% 还放不下才让卡片自己滚。
  const fit = layout.height * MIN_FIT_SCALE <= box.h - 16;

  // 谱面卡片自己滚：换行时把当前这一行滚进视野（只在换行时动，不跟每拍抢滚动条）。
  const sysIndex = layout.systems.findIndex((s) => s.boxes.some((b) => b.index === curMeasure));
  useEffect(() => {
    const wrap = wrapRef.current;
    const svg = svgRef.current;
    const sys = layout.systems[sysIndex];
    if (!wrap || !svg || !sys) return;
    const k = svg.getBoundingClientRect().height / layout.height;
    const top = sys.top * k;
    const bottom = (sys.top + layout.sysH) * k;
    if (top < wrap.scrollTop) wrap.scrollTop = Math.max(0, top - 10);
    else if (bottom > wrap.scrollTop + wrap.clientHeight) wrap.scrollTop = bottom - wrap.clientHeight + 10;
  }, [sysIndex, layout]);

  return (
    <div className="ps-wrap" ref={wrapRef}>
      <svg
        className="ps-svg"
        ref={svgRef}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        preserveAspectRatio="xMinYMin meet"
        style={fit ? { height: '100%' } : undefined}
      >
        {layout.systems.map((sys) => {
          const glyphs = collectGlyphs(sys, tl, layout.staves);
          const beams = beamGroups(glyphs);
          const beamed = new Map<Glyph, boolean>();
          for (const b of beams) for (const g of b.glyphs) beamed.set(g, b.stemDown);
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
                </g>
              ))}
              {sys.boxes[0] ? (
                <text className="ps-mnum" x={layout.width - RIGHT_PAD + 10} y={sys.top + 18}>
                  {sys.boxes[0].index + 1}
                </text>
              ) : null}

              {glyphs.map((g) => {
                const key = `${g.slot.e.index}-${g.item.hand}-${g.staff}`;
                const on = g.slot.e.index === currentEvent;
                if (g.item.rest) {
                  return (
                    <g key={key} onClick={() => onSeek(g.slot.e.index)}>
                      <rect className="ps-hit" x={g.x - 14} y={yOfStep(sys.top, g.staff, 6) - 8} width={28} height={60} />
                      <RestGlyph g={g} sysTop={sys.top} on={on} />
                    </g>
                  );
                }
                const group = beamed.get(g);
                return <NoteGlyph key={key} g={g} sysTop={sys.top} on={on} beamed={group !== undefined} stemDown={group ?? stemDownOf(g)} onSeek={onSeek} />;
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
