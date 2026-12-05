// 谱面零件：符头组（单音 / 和弦）、休止符、连梁、延音线。坐标都来自 staffLayout。
import { beamGeom, bottomLineY, headY, ledgerSteps, stemX, tiePath, yOfStep, type BeamGroup, type Glyph } from '../staffLayout';

type NoteProps = {
  g: Glyph;
  sysTop: number;
  on: boolean;
  /** 在连梁组里：符干与符尾由 Beam 画 */
  beamed: boolean;
  stemDown: boolean;
  onSeek: (eventIndex: number) => void;
};

/** 一个符头组：单音或和弦。 */
export function NoteGlyph({ g, sysTop, on, beamed, stemDown, onSeek }: NoteProps) {
  const { item, x, staff } = g;
  const pitches = item.pitches;
  const steps = pitches.map((p) => p.step);
  const top = Math.max(...steps);
  const bottom = Math.min(...steps);
  const hollow = item.value === 'whole' || item.value === 'half';
  const y0 = yOfStep(sysTop, staff, stemDown ? top : bottom);
  const y1 = yOfStep(sysTop, staff, stemDown ? bottom : top);
  const sx = stemX(x, stemDown);
  const stemEnd = stemDown ? y1 + 34 : y1 - 34;
  const flags = item.value === 'eighth' ? 1 : item.value === 'sixteenth' ? 2 : 0;
  const fingering = pitches.find((p) => p.finger)?.finger;
  return (
    <g
      className={`ps-note hand-${item.hand}${on ? ' on' : ''}`}
      data-staff={staff}
      data-x={x}
      onClick={() => onSeek(g.slot.e.index)}
      role="button"
      tabIndex={-1}
    >
      <rect className="ps-hit" x={x - 14} y={yOfStep(sysTop, staff, top) - 20} width={28} height={(top - bottom) * 6 + 40} />
      {pitches.map((p, i) => {
        const y = yOfStep(sysTop, staff, p.step);
        return (
          <g key={i}>
            {ledgerSteps(p.step).map((s) => (
              <line key={s} className="ps-ledger" x1={x - 11} x2={x + 11} y1={yOfStep(sysTop, staff, s)} y2={yOfStep(sysTop, staff, s)} />
            ))}
            {p.accidental ? (
              <text className="ps-acc" x={x - 17} y={y + 5}>
                {p.accidental}
              </text>
            ) : null}
            <ellipse className={`ps-head${hollow ? ' hollow' : ''}`} cx={x} cy={y} rx={7.4} ry={5.3} transform={`rotate(-18 ${x} ${y})`} />
            {item.dotted ? <circle className="ps-dot" cx={x + 12.5} cy={y - (p.step % 2 === 0 ? 3 : 0)} r={2} /> : null}
          </g>
        );
      })}
      {!beamed && item.value !== 'whole' ? <line className="ps-stem" x1={sx} x2={sx} y1={y0} y2={stemEnd} /> : null}
      {!beamed
        ? Array.from({ length: flags }, (_, i) => {
            const dir = stemDown ? -1 : 1;
            const sy = stemEnd + (stemDown ? -i * 8 : i * 8);
            return <path key={i} className="ps-flag" d={`M ${sx} ${sy} c ${6 * dir} ${4 * dir}, ${10 * dir} ${9 * dir}, ${7 * dir} ${16 * dir}`} />;
          })
        : null}
      {item.accent ? (
        <path
          className="ps-accent"
          d={stemDown ? `M ${x - 5} ${yOfStep(sysTop, staff, top) - 16} l 10 4 l -10 4` : `M ${x - 5} ${yOfStep(sysTop, staff, bottom) + 14} l 10 4 l -10 4`}
        />
      ) : null}
      {fingering ? (
        <text className="ps-finger" x={x} y={yOfStep(sysTop, staff, top) - 13}>
          {fingering}
        </text>
      ) : null}
      {item.lyric ? (
        <text className="ps-lyric" x={x} y={bottomLineY(sysTop, staff) + 30}>
          {item.lyric}
        </text>
      ) : null}
    </g>
  );
}

/** 休止符：整小节 / 二分 / 四分 / 八分 / 十六分。 */
export function RestGlyph({ g, sysTop, on }: { g: Glyph; sysTop: number; on: boolean }) {
  const { item, x, staff } = g;
  const mid = yOfStep(sysTop, staff, 4);
  if (item.value === 'whole') return <rect className={`ps-rest${on ? ' on' : ''}`} x={x - 7} y={yOfStep(sysTop, staff, 6)} width={14} height={5} />;
  if (item.value === 'half') return <rect className={`ps-rest${on ? ' on' : ''}`} x={x - 7} y={mid - 5} width={14} height={5} />;
  if (item.value === 'quarter') return <path className={`ps-rest-line${on ? ' on' : ''}`} d={`M ${x} ${mid - 16} l 5 7 l -6 6 l 5 8`} />;
  const top = mid - 8;
  const dots = item.value === 'sixteenth' ? 2 : 1;
  return (
    <g className={on ? 'on' : undefined}>
      <path className={`ps-rest-line${on ? ' on' : ''}`} d={`M ${x + 3} ${top} L ${x - 3} ${top + 22}`} />
      {Array.from({ length: dots }, (_, i) => (
        <circle key={i} className={`ps-rest${on ? ' on' : ''}`} cx={x + 1} cy={top + 2 + i * 7} r={2.8} />
      ))}
    </g>
  );
}

/** 连梁：这一组音符的符干 + 主梁 + 十六分的第二条梁。 */
export function Beam({ group, sysTop, on }: { group: BeamGroup; sysTop: number; on: boolean }) {
  const geom = beamGeom(group, sysTop);
  const hand = group.glyphs[0]!.item.hand;
  return (
    <g className={`ps-beam hand-${hand}${on ? ' on' : ''}`}>
      {geom.stems.map((s, i) => (
        <line key={i} className="ps-stem" x1={s.x} x2={s.x} y1={s.y0} y2={s.y1} />
      ))}
      <line className="ps-beam-line" x1={geom.from.x} y1={geom.from.y} x2={geom.to.x} y2={geom.to.y} />
      {geom.seconds.map((b, i) => (
        <line key={i} className="ps-beam-line" x1={b.x1} y1={b.y1} x2={b.x2} y2={b.y2} />
      ))}
    </g>
  );
}

/** 延音线：从当前符头连到下一个同音高（跨行时只画一小段出行的弧）。 */
export function Tie({ x1, x2, y, dir }: { x1: number; x2: number; y: number; dir: 1 | -1 }) {
  return <path className="ps-tie" d={tiePath(x1, x2, y, dir)} />;
}

/** 一组音符的符干方向（单音 / 和弦取平均）。 */
export function stemDownOf(g: Glyph): boolean {
  const steps = g.item.pitches.map((p) => p.step);
  const top = Math.max(...steps);
  const bottom = Math.min(...steps);
  return (top + bottom) / 2 >= 4;
}

/** 某个符头 y（给延音线用）。 */
export function pitchY(g: Glyph, sysTop: number, step: number): number {
  return yOfStep(sysTop, g.staff, step);
}

export { headY };
