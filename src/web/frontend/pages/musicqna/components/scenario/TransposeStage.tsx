// 移调：同一串音级，换一个调号就整体平移——谱面调号、音名、琴键一起换，级数一个都不动。
//
// 两种模式共用同一条链（选调 → 算七级 → 画谱 → 投影钢琴）：
// melody 用小星星第一句讲「唱名不偏移」，cadence 用 I–IV–V–I 讲「和声关系不偏移」。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KEY_TABLE,
  MAJOR_SEMIS,
  degreeCells,
  keySigOf,
  keySigText,
  markMapOfRow,
  spellScale,
  type KeyRow,
} from '../../../../components/theory/keytable';
import type { StageApi } from '../../types';
import StaffSVG, { type StaffNoteView } from '../stage/StaffSVG';

/** 落在 12 个琴键上的 12 个调号：C♭ / G♭ / C♯ 与 B / F♯ / D♭ 同键异名，不重复列。 */
const PICKER = KEY_TABLE.filter((k) => k.order >= -5 && k.order <= 6);

/** 小星星第一句：1 1 5 5 6 6 5 —— 级数串永远长这样。 */
const MELODY = [1, 1, 5, 5, 6, 6, 5];

/** I–IV–V–I：四个和弦的级数与半音偏移都固定，换调只是整体挪。 */
const CADENCE = [
  { roman: 'I', degrees: [1, 3, 5], semis: [0, 4, 7] },
  { roman: 'IV', degrees: [4, 6, 1], semis: [5, 9, 12] },
  { roman: 'V', degrees: [5, 7, 2], semis: [7, 11, 14] },
  { roman: 'I', degrees: [1, 3, 5], semis: [0, 4, 7] },
] as const;

const LETTERS = 'CDEFGAB';
const TREBLE_BOTTOM_DIA = 30; // E4 = 4 * 7 + 2

/** 按「拼写」算谱面第几步：B♭ 要写在 B 线上，不能借 A♯ 的位置。 */
function stepOfSpelling(name: string, midi: number): number {
  const letter = LETTERS.indexOf(name[0]!.toUpperCase());
  const shift = name.includes('♯') ? 1 : name.includes('♭') ? -1 : 0;
  const natural = midi - shift;
  const octave = Math.floor(natural / 12) - 1;
  return octave * 7 + letter - TREBLE_BOTTOM_DIA;
}

/** 第 n 级（可跨八度）：给出 midi、音名拼写与谱面位置。 */
function noteOf(row: KeyRow, degree: number, semis: number) {
  const midi = 60 + row.pc + semis;
  const name = spellScale(row)[degree - 1]!;
  return { midi, name, step: stepOfSpelling(name, midi) };
}

export default function TransposeStage({
  api,
  mode = 'melody',
  locked = false,
}: {
  api: StageApi;
  mode?: 'melody' | 'cadence';
  locked?: boolean;
}) {
  const [order, setOrder] = useState(0);
  const row = KEY_TABLE.find((k) => k.order === order) ?? KEY_TABLE[7]!;
  const [playing, setPlaying] = useState(-1);
  const timers = useRef<number[]>([]);
  // StageApi 每次发声都会重建，播放走 ref，effect 只依赖 setMarks（稳定）与当前调。
  const apiRef = useRef(api);
  apiRef.current = api;
  const setMarks = api.setMarks;

  const clearTimers = useCallback(() => {
    for (const t of timers.current) window.clearTimeout(t);
    timers.current = [];
  }, []);

  // 换调：钢琴上重新点出这个调的七个音级
  useEffect(() => {
    setMarks(markMapOfRow(row));
    setPlaying(-1);
    return clearTimers;
  }, [row, setMarks, clearTimers]);

  const cells = useMemo(() => degreeCells(row), [row]);
  const names = useMemo(() => spellScale(row), [row]);
  const shift = ((row.pc + 6) % 12) - 6;

  const notes: StaffNoteView[] = useMemo(() => {
    if (mode === 'melody') {
      return MELODY.map((degree, i) => {
        const note = noteOf(row, degree, MAJOR_SEMIS[degree - 1]!);
        return { midi: note.midi, step: note.step, slot: i, value: 'quarter' as const, active: playing === i };
      });
    }
    const out: StaffNoteView[] = [];
    CADENCE.forEach((chord, slot) => {
      chord.degrees.forEach((degree, k) => {
        const note = noteOf(row, degree, chord.semis[k]!);
        out.push({ midi: note.midi, step: note.step, slot, value: 'half', active: playing === slot });
      });
    });
    return out;
  }, [row, mode, playing]);

  const playMelody = (targets: KeyRow[]) => {
    clearTimers();
    const unit = 300;
    let t = 0;
    targets.forEach((r, ri) => {
      const target = degreeCells(r);
      MELODY.forEach((degree, i) => {
        const cell = target[degree - 1]!;
        const at = t;
        timers.current.push(
          window.setTimeout(() => {
            if (ri === targets.length - 1) setPlaying(i);
            apiRef.current.playNote(cell.midi, { ms: 280 });
          }, at),
        );
        t += unit;
      });
      t += 240; // 两遍之间留一个气口
    });
    timers.current.push(window.setTimeout(() => setPlaying(-1), t + 160));
  };

  const playCadence = (targets: KeyRow[]) => {
    clearTimers();
    const unit = 620;
    let t = 0;
    targets.forEach((r, ri) => {
      CADENCE.forEach((chord, i) => {
        const at = t;
        timers.current.push(
          window.setTimeout(() => {
            if (ri === targets.length - 1) setPlaying(i);
            chord.degrees.forEach((degree, k) => {
              apiRef.current.playNote(60 + r.pc + chord.semis[k]!, { ms: 560, velocity: 0.78 });
            });
          }, at),
        );
        t += unit;
      });
      t += 240;
    });
    timers.current.push(window.setTimeout(() => setPlaying(-1), t + 160));
  };

  const play = () => (mode === 'melody' ? playMelody([row]) : playCadence([row]));
  const playCompare = () =>
    mode === 'melody' ? playMelody([KEY_TABLE[7]!, row]) : playCadence([KEY_TABLE[7]!, row]);

  return (
    <div className={`ts-wrap${locked ? ' locked' : ''}`}>
      <div className="ts-picker" role="tablist" aria-label="12 个调">
        {PICKER.map((k) => (
          <button
            type="button"
            key={k.order}
            role="tab"
            aria-selected={k.order === order}
            className={`ts-key${k.order === order ? ' on' : ''}${k.type === 'none' ? ' none' : ''}`}
            disabled={locked}
            onClick={() => setOrder(k.order)}
            title={`${k.name} 大调 · ${keySigText(k)}`}
          >
            <b>{k.name}</b>
            <em>{k.count ? `${k.count}${k.type === 'sharp' ? '♯' : '♭'}` : '—'}</em>
          </button>
        ))}
      </div>

      <div className="ts-staff">
        <StaffSVG clef="treble" notes={notes} keySig={keySigOf(row)} showLabels={false} />
        <p className="ts-caption">
          <b>
            {row.name} 大调 · {keySigText(row)}
          </b>
          <span>
            {mode === 'melody' ? '同一句 1 1 5 5 6 6 5' : '同一组级数 I–IV–V–I'} · 整体平移 {shift > 0 ? `+${shift}` : shift} 个半音 ·
            写法变了，相对关系没变
          </span>
        </p>
      </div>

      {mode === 'melody' ? (
        <div className="ts-cells" role="list" aria-label="这句旋律的音级">
          {MELODY.map((degree, i) => (
            <button
              type="button"
              role="listitem"
              key={`${i}-${degree}`}
              className={`ts-cell${playing === i ? ' on' : ''}${degree === 1 ? ' root' : ''}`}
              disabled={locked}
              onClick={() => {
                clearTimers();
                setPlaying(i);
                apiRef.current.playNote(cells[degree - 1]!.midi, { ms: 720 });
                timers.current.push(window.setTimeout(() => setPlaying(-1), 720));
              }}
              title={`第 ${degree} 级 · ${names[degree - 1]}`}
            >
              <b>{cells[degree - 1]!.solfa}</b>
              <span>{names[degree - 1]}</span>
              <i>{degree}</i>
            </button>
          ))}
        </div>
      ) : (
        <div className="ts-chords" role="list" aria-label="I–IV–V–I">
          {CADENCE.map((chord, i) => (
            <button
              type="button"
              role="listitem"
              key={`${chord.roman}-${i}`}
              className={`ts-chord${playing === i ? ' on' : ''}${i === 0 || i === 3 ? ' root' : ''}`}
              disabled={locked}
              onClick={() => {
                clearTimers();
                setPlaying(i);
                chord.degrees.forEach((degree, k) => {
                  apiRef.current.playNote(60 + row.pc + chord.semis[k]!, { ms: 900, velocity: 0.8 });
                });
                timers.current.push(window.setTimeout(() => setPlaying(-1), 900));
              }}
              title={`${chord.roman}：${chord.degrees.map((d) => names[d - 1]).join(' ')}`}
            >
              <b>{chord.roman}</b>
              <span>{chord.degrees.map((d) => names[d - 1]).join(' · ')}</span>
            </button>
          ))}
        </div>
      )}

      <div className="ts-actions">
        <button type="button" className="q-btn primary" disabled={locked} onClick={play}>
          {mode === 'melody' ? '听这句旋律' : '听 I–IV–V–I'}
        </button>
        <button type="button" className="q-btn" disabled={locked || row.pc === 0} onClick={playCompare}>
          先听 C 调，再听这个调
        </button>
        <span className="ts-hint">
          {mode === 'melody'
            ? '点任意一级单听；钢琴上点的是这个调的七个音级'
            : '四个和弦的级数不变，只换了绝对音高'}
        </span>
      </div>
    </div>
  );
}
