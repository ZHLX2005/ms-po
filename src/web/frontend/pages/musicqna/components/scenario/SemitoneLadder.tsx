// 「按半音递增」舞台：回答「移调是不是递增的？只是升降符号？」。
//
// 这一块只做一件事：把 12 个半音档一字排开。往右一格，音真的高了半音（琴键右移一格、
// 同一句旋律整体上移），但调号不是跟着 +1——0 个、5 个降号、2 个升号……跳着走。
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  KEY_TABLE,
  MAJOR_SEMIS,
  degreeCells,
  keySigOf,
  keySigText,
  markMapOfRow,
} from '../../../../components/theory/keytable';
import type { StageApi } from '../../types';
import StaffSVG, { type StaffNoteView } from '../stage/StaffSVG';
import { noteOf } from './staff-spelling';

const MELODY = [1, 1, 5, 5, 6, 6, 5];

/** 每个半音挑「记号最少」的写法；并列时取降号（F♯ / G♭ 选 G♭，与五度圈的降号方向一致）。 */
const BY_PC = Array.from({ length: 12 }, (_, pc) => {
  const rows = KEY_TABLE.filter((k) => k.pc === pc);
  return rows.sort((a, b) => a.count - b.count || (a.type === 'flat' ? -1 : 1))[0]!;
});

export default function SemitoneLadder({ api, locked = false }: { api: StageApi; locked?: boolean }) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(-1);
  const row = BY_PC[step]!;
  const timers = useRef<number[]>([]);
  const apiRef = useRef(api);
  apiRef.current = api;
  const setMarks = api.setMarks;

  const clearTimers = useCallback(() => {
    for (const t of timers.current) window.clearTimeout(t);
    timers.current = [];
  }, []);

  useEffect(() => {
    setMarks(markMapOfRow(row));
    setPlaying(-1);
    return clearTimers;
  }, [row, setMarks, clearTimers]);

  const sig = keySigOf(row);
  const notesStartX = sig ? 104 + sig.count * 10 + 26 : undefined;
  const notes: StaffNoteView[] = MELODY.map((degree, i) => {
    const note = noteOf(row, degree, MAJOR_SEMIS[degree - 1]!);
    return { midi: note.midi, step: note.step, slot: i, value: 'quarter' as const, active: playing === i };
  });

  const play = (targets: typeof BY_PC) => {
    clearTimers();
    const unit = 300;
    let t = 0;
    targets.forEach((r, ri) => {
      const target = degreeCells(r);
      MELODY.forEach((degree, i) => {
        const at = t;
        timers.current.push(
          window.setTimeout(() => {
            if (ri === targets.length - 1) setPlaying(i);
            apiRef.current.playNote(target[degree - 1]!.midi, { ms: 280 });
          }, at),
        );
        t += unit;
      });
      t += 240;
    });
    timers.current.push(window.setTimeout(() => setPlaying(-1), t + 160));
  };

  const stepText =
    step === 0
      ? 'C 大调原样：0 个半音，0 个记号。'
      : `C → ${row.name}：整体 +${step} 个半音，调号 ${keySigText(row)}。`;

  return (
    <div className={`sl-wrap${locked ? ' locked' : ''}`}>
      <div className="sl-rail" role="tablist" aria-label="从 C 往上 12 个半音">
        {BY_PC.map((k, i) => (
          <button
            type="button"
            key={k.pc}
            role="tab"
            aria-selected={i === step}
            className={`sl-key${i === step ? ' on' : ''}${k.type === 'none' ? ' none' : ''}`}
            disabled={locked}
            onClick={() => setStep(i)}
            title={`${k.name} 大调 · ${keySigText(k)}`}
          >
            <i>{i === 0 ? '原调' : `+${i}`}</i>
            <b>{k.name}</b>
            <em>{k.count ? `${k.count}${k.type === 'sharp' ? '♯' : '♭'}` : '—'}</em>
          </button>
        ))}
      </div>

      <div className="sl-staff">
        <StaffSVG clef="treble" notes={notes} keySig={sig} notesStartX={notesStartX} showLabels={false} />
        <p className="sl-caption">
          <b>
            {row.name} 大调 · {keySigText(row)}
          </b>
          <span>同一句 1 1 5 5 6 6 5，整体高了 {step} 个半音</span>
        </p>
      </div>

      <div className="sl-side">
        <p className="sl-step">{stepText}</p>
        <p className="sl-note">
          记号数这一排：{BY_PC.map((k) => k.count).join(' ')} —— 不是递增的。递增的是音高（12 格一圈），调号只是跟着换写法。
        </p>
      </div>

      <div className="sl-actions">
        <button type="button" className="q-btn" disabled={locked || step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>
          ← 降半音
        </button>
        <button
          type="button"
          className="q-btn"
          disabled={locked || step === 11}
          onClick={() => setStep((s) => Math.min(11, s + 1))}
        >
          升半音 →
        </button>
        <button type="button" className="q-btn primary" disabled={locked} onClick={() => play([row])}>
          听这句
        </button>
        <button type="button" className="q-btn" disabled={locked || step === 0} onClick={() => play([BY_PC[0]!, row])}>
          先听 C，再听这个
        </button>
        <span className="sl-hint">点任一档单听这一句；钢琴上点的是这个调的七个音级</span>
      </div>
    </div>
  );
}
