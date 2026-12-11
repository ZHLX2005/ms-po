// 单行五线谱：只负责把「第几步」画成线、间、加线和音符。
// 点击音符 = 把谱面映射回钢琴；这是谱面与琴键之间唯一的交互入口。
import type { KeyboardEvent } from 'react';
import { noteName } from '../../../../components/theory/theory';
import { keySigSteps, stepLabel, stepOf } from '../../../../components/theory/staff';
import type { Accidental, Clef, KeySignature, NoteValue } from '../../types';

const LINE_GAP = 13;
const TOP_LINE_Y = 52;
const BOTTOM_LINE_Y = TOP_LINE_Y + LINE_GAP * 4;
const STAFF_LEFT = 74;
const STAFF_RIGHT = 402;
const NOTE_BASE_X = 268;

export type StaffNoteView = {
  midi: number;
  /** 谱面位置覆盖：等音写法（F♯ 写在 F 间，G♭ 写在 G 线） */
  step?: number;
  accidental?: Accidental;
  value?: NoteValue;
  active?: boolean;
  ghost?: boolean;
  label?: string;
  /** 横坐标槽位：同一步里的和弦共用一个槽，不同步依次往右排 */
  slot?: number;
  /** 附点：时值增加一半，画在符头右边 */
  dotted?: boolean;
  /** 休止符：不画符头，改画对应的休止记号 */
  rest?: NoteValue;
};

type Props = {
  clef: Clef;
  notes: StaffNoteView[];
  activeMidi?: number | null;
  onPick?: (midi: number) => void;
  /** 是否在音符右侧写音名与线间位置（快速映射页会关掉，改在列表里写） */
  showLabels?: boolean;
  /** 多个音符横向铺开（默认）还是全部对齐在同一列（映射表用） */
  layout?: 'spread' | 'stack';
  /** 这些「线 / 间」整条都可以点：用来做快速映射，不用瞄准小圆点 */
  pickSteps?: number[];
  onPickStep?: (step: number) => void;
  /** 调号：画在谱号后，并把被调号覆盖的临时记号省掉 */
  keySig?: KeySignature;
  /** 高亮第几个升降号（0 起）：讲「这一格新加的是哪个」时用 */
  keySigHot?: number;
  /** 第一个音符的左边缘：讲调号时让音符紧跟在记号后面，不留一大段空 */
  notesStartX?: number;
  /** 拍号：上数 / 下数 */
  timeSig?: [number, number];
  /** 小节线所在的槽位 */
  barlines?: number[];
};

const yOf = (step: number) => BOTTOM_LINE_Y - step * (LINE_GAP / 2);

function stemFor(step: number) {
  // 中线以上的音符符干朝下，中线以下朝上；长度固定，视觉上够用即可。
  return step >= 4 ? { x: -10, y2: 36 } : { x: 10, y2: -36 };
}

/** 休止符：四种时值各画一个能认出来的记号，位置按五线谱的固定高度。 */
function RestGlyph({ value }: { value: NoteValue }) {
  const mid = yOf(4);
  if (value === 'whole') {
    // 全休止：挂在第四线下面
    return <rect x="-8" y={yOf(6)} width="16" height="6" className="staff-rest" />;
  }
  if (value === 'half') {
    // 二分休止：坐在第三线上
    return <rect x="-8" y={yOf(4) - 6} width="16" height="6" className="staff-rest" />;
  }
  if (value === 'quarter') {
    return (
      <path
        d={`M2 ${mid - 14} L-4 ${mid - 3} L3 ${mid + 2} L-4 ${mid + 10} L2 ${mid + 15}`}
        className="staff-rest-line"
      />
    );
  }
  const eighthTop = mid - 12;
  return (
    <g>
      <path d={`M-3 ${eighthTop} L6 ${eighthTop + 11}`} className="staff-rest-line" />
      <circle cx="-4" cy={eighthTop} r="2.1" className="staff-rest" />
    </g>
  );
}

function NoteGlyph({ midi, step, accidental, value = 'quarter', active, ghost, onPick, compact = false, dotted = false, rest }: {
  midi: number;
  step: number;
  accidental?: Accidental;
  value?: NoteValue;
  active?: boolean;
  ghost?: boolean;
  onPick?: (midi: number) => void;
  /** 映射表用：符头压扁成小横点，同一列叠 11 个也不会糊成一团 */
  compact?: boolean;
  dotted?: boolean;
  rest?: NoteValue;
}) {
  const y = yOf(step);
  if (rest) {
    return (
      <g className={`staff-rest-glyph${active ? ' on' : ''}${ghost ? ' ghost' : ''}`}>
        <RestGlyph value={rest} />
      </g>
    );
  }

  const hollow = !compact && (value === 'whole' || value === 'half');
  const stem = value === 'whole' || compact ? null : stemFor(step);
  const flag = value === 'eighth';
  const cls = `staff-note-head${active ? ' on' : ''}${ghost ? ' ghost' : ''}${onPick ? ' pickable' : ''}`;

  const activate = () => onPick?.(midi);
  const onKey = (e: KeyboardEvent<SVGGElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      activate();
    }
  };

  return (
    <g
      className={cls}
      role={onPick ? 'button' : undefined}
      tabIndex={onPick ? 0 : undefined}
      aria-label={onPick ? `在钢琴上试听 ${noteName(midi)}` : undefined}
      onClick={onPick ? activate : undefined}
      onKeyDown={onPick ? onKey : undefined}
    >
      {onPick ? <circle cx="0" cy={y} r="15" className="staff-hit" /> : null}
      {accidental ? <text x="-24" y={y + 4.5} className="staff-acc">{accidental}</text> : null}
      <ellipse
        cx="0"
        cy={y}
        rx={compact ? 7.4 : 9.2}
        ry={compact ? 2.9 : 6.4}
        transform={compact ? undefined : `rotate(-16 0 ${y})`}
        className={`staff-head${hollow ? ' hollow' : ''}`}
      />
      {dotted ? <circle cx="14" cy={y} r="2.2" className="staff-dot" /> : null}
      {stem ? <line x1={stem.x} x2={stem.x} y1={y + (stem.y2 > 0 ? 1 : -1)} y2={y + stem.y2} className="staff-stem" /> : null}
      {stem && flag ? (
        <path
          d={stem.y2 > 0 ? `M${stem.x} ${y + stem.y2} q12 0 10 -11` : `M${stem.x} ${y + stem.y2} q12 0 10 11`}
          className="staff-flag"
        />
      ) : null}
    </g>
  );
}

export default function StaffSVG({
  clef,
  notes,
  activeMidi,
  onPick,
  showLabels = true,
  layout = 'spread',
  pickSteps,
  onPickStep,
  keySig,
  keySigHot,
  notesStartX,
  timeSig,
  barlines,
}: Props) {
  const lines = [0, 1, 2, 3, 4].map((i) => TOP_LINE_Y + i * LINE_GAP);
  const slots = notes.map((n, i) => n.slot ?? i);
  const maxSlot = Math.max(0, ...slots, ...(barlines ?? []));
  const baseX = timeSig ? 240 : keySig ? 250 : NOTE_BASE_X;
  const hasSymbol = Boolean(keySig || timeSig);
  const leftEdge = hasSymbol && notesStartX ? notesStartX : baseX;
  // 有谱号后的符号时从固定起点往右排，避免音符压到调号 / 拍号上；
  // 没有符号时才以谱面中心为轴左右摊开。
  const avail = STAFF_RIGHT - 6 - leftEdge;
  const spread = layout === 'stack' ? 0 : maxSlot > 0 ? Math.min(56, (hasSymbol ? avail : 180) / maxSlot) : 0;
  const startX = hasSymbol ? leftEdge : baseX - (spread * maxSlot) / 2;
  const sigSteps = keySigSteps(clef, keySig);

  return (
    <svg className="staff-svg" viewBox="0 14 460 138" role="img" aria-label={`${clef === 'treble' ? '高音' : '低音'}谱表`}>
      {lines.map((y) => (
        <line key={y} x1={STAFF_LEFT} x2={STAFF_RIGHT} y1={y} y2={y} className="staff-line" />
      ))}
      <text x="26" y={clef === 'treble' ? 90 : 82} className="staff-clef">
        {clef === 'treble' ? '𝄞' : '𝄢'}
      </text>

      {sigSteps.map((step, i) => (
        <text key={`sig-${step}-${i}`} x={104 + i * 10} y={yOf(step) + 5} className={`staff-keysig${i === keySigHot ? ' hot' : ''}`}>
          {keySig?.type === 'flat' ? '♭' : '♯'}
        </text>
      ))}

      {timeSig ? (
        <>
          <text x="182" y="75" className="staff-timesig">{timeSig[0]}</text>
          <text x="182" y="99" className="staff-timesig">{timeSig[1]}</text>
        </>
      ) : null}

      {barlines?.map((slot) => (
        <line
          key={`bar-${slot}`}
          x1={startX + slot * spread}
          x2={startX + slot * spread}
          y1={TOP_LINE_Y - 7}
          y2={BOTTOM_LINE_Y + 7}
          className="staff-bar"
        />
      ))}

      {pickSteps?.map((s) => (
        <rect
          key={`band-${s}`}
          x={STAFF_LEFT - 18}
          y={yOf(s) - LINE_GAP / 4}
          width={STAFF_RIGHT - STAFF_LEFT + 36}
          height={LINE_GAP / 2}
          className="staff-band"
          onClick={() => onPickStep?.(s)}
        >
          <title>{stepLabel(s)}</title>
        </rect>
      ))}

      {notes.map((note, i) => {
        const isRest = !!note.rest;
        const step = isRest ? 4 : note.step ?? stepOf(note.midi, clef);
        const x = startX + (note.slot ?? i) * spread;
        const ledgers: number[] = [];
        if (!isRest && step < 0) for (let s = -2; s >= step; s -= 2) ledgers.push(s);
        if (!isRest && step > 8) for (let s = 10; s <= step; s += 2) ledgers.push(s);
        const showText = showLabels && !isRest && (note.active || notes.length <= 2);
        return (
          <g key={`${note.midi}-${i}`} transform={`translate(${x} 0)`}>
            {ledgers.map((s) => (
              <line key={s} x1="-17" x2="17" y1={yOf(s)} y2={yOf(s)} className="staff-ledger" />
            ))}
            <NoteGlyph
              midi={note.midi}
              step={step}
              accidental={note.accidental}
              value={note.value}
              active={note.active || activeMidi === note.midi}
              ghost={note.ghost}
              onPick={isRest ? undefined : onPick}
              compact={layout === 'stack'}
              dotted={note.dotted}
              rest={note.rest}
            />
            <text x={note.dotted ? 25 : 18} y={yOf(step) + 4} className={`staff-note-label${note.active ? ' on' : ''}`}>
              {showText ? note.label ?? noteName(note.midi) : ''}
            </text>
            {showText ? (
              <text x={note.dotted ? 25 : 18} y={yOf(step) + 17} className="staff-note-sub">
                {stepLabel(step)}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
