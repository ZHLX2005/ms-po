// 全屏 88 键钢琴：始终固定在底部，是所有模块共同的「舞台」。
// 只负责画键、收手势、把 marks 投影到键面上；发声与模块逻辑由上层给回调。
import { useCallback, useEffect, useRef } from 'react';
import { isBlackPc, noteName, octaveOf, pcOf } from '../theory/theory';

export type KeyTone = 'root' | 'tone' | 'guide' | 'accent' | 'dim';
export type KeyMark = { label?: string; sub?: string; tone?: KeyTone; dot?: boolean };
export type MarkMap = Record<number, KeyMark>;

export interface PianoProps {
  marks: MarkMap;
  pressed: Set<number>;
  onDown: (midi: number) => void;
  onUp: (midi: number) => void;
  disabled?: boolean;
}

const WHITE_LOW = 21;
const WHITE_HIGH = 108;

export type KeyGeometry = {
  whites: number[];
  blacks: { midi: number; whiteIndex: number }[];
  whitePct: number;
  blackPct: number;
};

/** 88 键的几何：52 个白键等分宽度，黑键压在两个白键的交界上。
 *  下落音符 / 任何要和琴键对齐的东西都从这里取位置，别再自己算一遍。 */
export const KEY_GEOMETRY: KeyGeometry = (() => {
  const whites: number[] = [];
  const blacks: { midi: number; whiteIndex: number }[] = [];
  for (let m = WHITE_LOW; m <= WHITE_HIGH; m++) {
    if (isBlackPc(pcOf(m))) blacks.push({ midi: m, whiteIndex: whites.length - 1 });
    else whites.push(m);
  }
  const whitePct = 100 / whites.length;
  return { whites, blacks, whitePct, blackPct: whitePct * 0.58 };
})();

/** 某个 MIDI 在键盘轨道里的位置（百分比）；超出 88 键返回 null。 */
export function keyRectPct(midi: number, g: KeyGeometry = KEY_GEOMETRY): { left: number; width: number } | null {
  const black = g.blacks.find((b) => b.midi === midi);
  if (black) return { left: (black.whiteIndex + 1) * g.whitePct - g.blackPct / 2, width: g.blackPct };
  const wi = g.whites.indexOf(midi);
  return wi < 0 ? null : { left: wi * g.whitePct, width: g.whitePct };
}

export default function Piano({ marks, pressed, onDown, onUp, disabled = false }: PianoProps) {
  const downRef = useRef(false);
  const activeRef = useRef<Set<number>>(new Set());

  const { whites, blacks, whitePct, blackPct } = KEY_GEOMETRY;

  const press = useCallback(
    (midi: number) => {
      if (disabled) return;
      if (activeRef.current.has(midi)) return;
      activeRef.current.add(midi);
      onDown(midi);
    },
    [disabled, onDown],
  );

  const lift = useCallback(
    (midi: number) => {
      if (!activeRef.current.delete(midi)) return;
      onUp(midi);
    },
    [onUp],
  );

  const liftAll = useCallback(() => {
    downRef.current = false;
    const ids = [...activeRef.current];
    activeRef.current.clear();
    ids.forEach((m) => onUp(m));
  }, [onUp]);

  useEffect(() => {
    const onUpWin = () => liftAll();
    window.addEventListener('pointerup', onUpWin);
    window.addEventListener('pointercancel', onUpWin);
    window.addEventListener('blur', onUpWin);
    return () => {
      window.removeEventListener('pointerup', onUpWin);
      window.removeEventListener('pointercancel', onUpWin);
      window.removeEventListener('blur', onUpWin);
    };
  }, [liftAll]);

  // 只负责鼠标 / 触摸；电脑键盘绑定在 PianoDock 里，按用户配置分发。

  return (
    <div className={`piano${disabled ? ' piano--dim' : ''}`}>
      <div className="piano-keys" onPointerDown={() => (downRef.current = true)}>
        {whites.map((midi, _idx) => {
          const mark = marks[midi];
          const isOn = pressed.has(midi);
          const isC = pcOf(midi) === 0;
          return (
            <div
              key={midi}
              className={`pk pk-white${mark?.tone ? ` tone-${mark.tone}` : ''}${isOn ? ' is-on' : ''}`}
              style={{ width: `${whitePct}%` }}
              onPointerDown={(e) => {
                e.preventDefault();
                downRef.current = true;
                press(midi);
              }}
              onPointerUp={() => lift(midi)}
              onPointerEnter={(e) => {
                if (downRef.current && (e.buttons > 0 || e.pointerType === 'touch')) press(midi);
              }}
              onPointerLeave={() => lift(midi)}
              title={noteName(midi)}
            >
              {mark?.dot || mark?.tone ? <span className={`pk-dot tone-${mark?.tone ?? 'tone'}`} /> : null}
              {(mark?.label || mark?.sub) && (
                <span className="pk-mark">
                  {mark?.label ? <b>{mark.label}</b> : null}
                  {mark?.sub ? <i>{mark.sub}</i> : null}
                </span>
              )}
              {isC ? <span className="pk-oct">{`C${octaveOf(midi)}`}</span> : null}
            </div>
          );
        })}
        {blacks.map(({ midi, whiteIndex }) => {
          const mark = marks[midi];
          const isOn = pressed.has(midi);
          return (
            <div
              key={midi}
              className={`pk pk-black${mark?.tone ? ` tone-${mark.tone}` : ''}${isOn ? ' is-on' : ''}`}
              style={{ left: `${(whiteIndex + 1) * whitePct - blackPct / 2}%`, width: `${blackPct}%` }}
              onPointerDown={(e) => {
                e.preventDefault();
                downRef.current = true;
                press(midi);
              }}
              onPointerUp={() => lift(midi)}
              onPointerEnter={(e) => {
                if (downRef.current && (e.buttons > 0 || e.pointerType === 'touch')) press(midi);
              }}
              onPointerLeave={() => lift(midi)}
              title={noteName(midi)}
            >
              {(mark?.dot || mark?.tone) && <span className={`pk-dot tone-${mark?.tone ?? 'tone'}`} />}
              {mark?.label ? <span className="pk-mark pk-mark--black">{mark.label}</span> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}


