// 调号地图：15 个调号排成五度圈的一条线，点哪个调，五线谱、钢琴与解释一起换。
//
// 这是「一个知识点 = 一个可操作的程序」：调号表不是一张静态图，而是可以点、可以听、
// 可以把七个音级同时点亮的对象。唱名是位置（do 跟着主音走），音名是键的名字（固定）。
import { useCallback, useEffect, useRef, useState } from 'react';
import { noteName } from '../../../../components/theory/theory';
import {
  KEY_TABLE,
  degreeCells,
  keySigOf,
  keySigText,
  markMapOfRow,
  recognition,
  type KeyRow,
} from '../../../../components/theory/keytable';
import type { StageApi } from '../../types';
import StaffSVG from './StaffSVG';

const DEFAULT_ORDER = -3; // E♭ 大调：3 个降号，跟练习曲里见到的那一串一样

export default function KeySigStage({ api, onRowChange, locked = false }: { api: StageApi; onRowChange?: (row: KeyRow) => void; locked?: boolean }) {
  const [order, setOrder] = useState(DEFAULT_ORDER);
  const row = KEY_TABLE.find((k) => k.order === order) ?? KEY_TABLE[7]!;
  const cells = degreeCells(row);
  const sig = keySigOf(row);
  const rec = recognition(row);
  const [active, setActive] = useState(-1);
  const timers = useRef<number[]>([]);
  // StageApi 是个每次发声都会重建的对象（pressed / lastNote 变化），
  // 依赖它做 effect 会把正在播放的音阶反复打断。播放走 ref 取最新值，
  // effect 只依赖「当前调」与稳定的 setMarks。
  const apiRef = useRef(api);
  apiRef.current = api;
  const setMarks = api.setMarks;

  const clearTimers = useCallback(() => {
    for (const t of timers.current) window.clearTimeout(t);
    timers.current = [];
  }, []);

  // 换调：钢琴上把七个音级整体点亮（do 用陶土色，其余墨绿）
  useEffect(() => {
    setMarks(markMapOfRow(row));
    setActive(-1);
    onRowChange?.(row);
    return clearTimers;
  }, [row, setMarks, clearTimers, onRowChange]);

  const playDegree = (index: number) => {
    clearTimers();
    const cell = cells[index];
    if (!cell) return;
    setActive(index);
    apiRef.current.playNote(cell.midi, { ms: 760 });
    timers.current.push(window.setTimeout(() => setActive(-1), 760));
  };

  /** 音阶：从 do 到 si 逐级走一遍，听见「调号 = 这一串固定的键」。 */
  const playScale = () => {
    clearTimers();
    cells.forEach((cell, i) => {
      timers.current.push(
        window.setTimeout(() => {
          setActive(i);
          apiRef.current.playNote(cell.midi, { ms: 300, velocity: 0.85 });
        }, i * 270),
      );
    });
    timers.current.push(window.setTimeout(() => setActive(-1), cells.length * 270 + 320));
  };

  /** 主和弦：do–mi–sol 同时响，确认这个调「家」的位置。 */
  const playChord = () => {
    clearTimers();
    [0, 2, 4].forEach((i) => {
      const cell = cells[i];
      if (!cell) return;
      setActive(i);
      apiRef.current.playNote(cell.midi, { ms: 1000, velocity: 0.82 });
    });
    timers.current.push(window.setTimeout(() => setActive(-1), 1000));
  };

  return (
    <div className={`ks-wrap${locked ? ' locked' : ''}`}>
      {/* 15 个调号按五度圈展开：左边 7 个降号调，中间 C，右边 7 个升号调 */}
      <div className="ks-strip">
        <div className="ks-axis">
          <span>♭ 降号方向 · 越往左降号越多</span>
          <span>越往右升号越多 · 升号方向 ♯</span>
        </div>
        <div className="ks-keys" role="tablist" aria-label="15 个调号">
          {KEY_TABLE.map((k) => (
            <button
              type="button"
              key={k.order}
              role="tab"
              aria-selected={k.order === order}
              className={`ks-key${k.order === order ? ' on' : ''}${k.type === 'none' ? ' none' : ''}`}
              disabled={locked}
              onClick={() => setOrder(k.order)}
              title={`${k.name} 大调 / ${k.minor} · ${keySigText(k)}`}
            >
              <b>{k.name}</b>
              <em>{k.count === 0 ? '—' : `${k.count}${k.type === 'sharp' ? '♯' : '♭'}`}</em>
              <i>{k.minor}</i>
            </button>
          ))}
        </div>
      </div>

      <div className="ks-main">
        <div className="ks-staff">
          <StaffSVG clef="treble" notes={[]} keySig={sig} />
          <p className="ks-caption">
            <b>
              {row.name} 大调 · {keySigText(row)}
            </b>
            <span>
              关系小调 {row.minor} · 唱名 do = <b>{row.name}</b>
              {row.type === 'none' ? '（全在白键上）' : ` · 谱号后固定写 ${row.count} 个${row.type === 'sharp' ? '升' : '降'}号`}
            </span>
          </p>
        </div>

        <div className="ks-detail">
          <div className="ks-rule">
            <p className={row.type === 'sharp' ? 'on' : ''}>
              <b>升号</b>最后一个升号 + 半音 = 主音（F♯→G，C♯→D）
            </p>
            <p className={row.type === 'flat' ? 'on' : ''}>
              <b>降号</b>倒数第二个降号 = 主音；只有 1 个降号时是 F 大调
            </p>
          </div>

          <p className="ks-recog">
            <b>{rec.headline}</b>
            <span>{rec.detail}</span>
          </p>

          <div className="ks-degrees">
            {cells.map((cell, i) => (
              <button
                type="button"
                key={cell.degree}
                className={`ks-degree${i === active ? ' on' : ''}${cell.degree === 1 ? ' root' : ''}`}
                disabled={locked}
                onClick={() => playDegree(i)}
                title={`${cell.name} · ${noteName(cell.midi)}`}
              >
                <b>{cell.solfa}</b>
                <span>{cell.name}</span>
                <i>{cell.degree}</i>
              </button>
            ))}
          </div>

          <div className="ks-actions">
            <button type="button" className="q-btn primary" disabled={locked} onClick={playScale}>听音阶</button>
            <button type="button" className="q-btn" disabled={locked} onClick={playChord}>听主和弦</button>
            <span className="ks-hint">点任意一级单独听；钢琴上同步标出这七个键</span>
          </div>
        </div>
      </div>
    </div>
  );
}
