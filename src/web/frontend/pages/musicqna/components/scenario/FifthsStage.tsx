// 五度圈：调号不是「按半音平移」长出来的，是一格一格按纯五度加上去的。
//
// 舞台只做一件事：让你亲眼看见「多走一格 = 多一个记号」，并且新加的正好是上一调的第四级
// （升号方向）或第七级（降号方向）。谱面上把最新那个记号点亮，钢琴上点出这一调的七个音级。
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  KEY_TABLE,
  DEGREE_NAMES,
  accidentalNames,
  degreeCells,
  keySigOf,
  keySigText,
  markMapOfRow,
  spellScale,
} from '../../../../components/theory/keytable';
import type { StageApi } from '../../types';
import StaffSVG from '../stage/StaffSVG';

const C = KEY_TABLE[7]!; // 五度圈原点：order 0

export default function FifthsStage({ api, locked = false }: { api: StageApi; locked?: boolean }) {
  const [order, setOrder] = useState(0);
  const [from, setFrom] = useState(0);
  const row = KEY_TABLE.find((k) => k.order === order) ?? C;
  const prev = KEY_TABLE.find((k) => k.order === from) ?? C;
  const delta = order - from;
  const [playing, setPlaying] = useState(-1);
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
  const added = accidentalNames(row);
  const newest = added.at(-1);
  const scale = spellScale(row);
  const pick = (next: number) => {
    if (next < -7 || next > 7) return;
    setFrom(order);
    setOrder(next);
  };

  const playScale = () => {
    clearTimers();
    const cells = degreeCells(row);
    cells.forEach((cell, i) => {
      timers.current.push(
        window.setTimeout(() => {
          setPlaying(i);
          apiRef.current.playNote(cell.midi, { ms: 300, velocity: 0.85 });
        }, i * 270),
      );
    });
    timers.current.push(window.setTimeout(() => setPlaying(-1), cells.length * 270 + 300));
  };

  // 谱面只画调号：这一块的主角是「记号怎么长出来」，七个音交给钢琴与「听音阶」

  /** 这一跳多出来的记号说明：相邻一格只加一个，跨格就一次加好几个。 */
  const stepText = (() => {
    if (delta === 0) {
      return row.count === 0
        ? 'C 大调没有升降号，这里是五度圈的原点。'
        : `${row.name} 大调：${keySigText(row)}。`;
    }
    const dir = delta > 0 ? '右' : '左';
    const move = delta > 0 ? '上行' : '下行';
    const steps = Math.abs(delta);
    const signs = delta > 0 ? '升号' : '降号';
    return `${prev.name} → ${row.name}：${dir}移 ${steps} 格（${move} ${steps} 个纯五度），多了 ${steps} 个${signs}。`;
  })();

  /** 相邻一格时，新加的记号在两边的调里分别是什么级；跨格则提醒「一格一格走」。 */
  const noteText = (() => {
    if (!newest) {
      return '从 C 往右一格是 G，会多出第一个升号 F♯；往左一格是 F，会多出第一个降号 B♭。';
    }
    if (Math.abs(delta) !== 1) {
      return `这一格最新加的是 ${newest}。跨格走会一次多好几个记号——只有一格一格走，才能看见「新加的那个正好是上一格的第四级或第七级」。`;
    }
    const degree = row.type === 'sharp' ? '第 7 级（导音）' : '第 4 级';
    const prevDegree = row.type === 'sharp' ? '第 4 级' : '第 7 级';
    return `${newest} 是上一格 ${prev.name} 的${prevDegree}，也是本调 ${row.name} 的${degree}——它必须${row.type === 'sharp' ? '升' : '降'}，音阶才符合全全半全全全半。`;
  })();

  return (
    <div className={`fi-wrap${locked ? ' locked' : ''}`}>
      <div className="fi-rail" role="tablist" aria-label="五度圈上的 15 个调号">
        <div className="fi-axis">
          <span>♭ 降号方向 · 下行五度</span>
          <span>上行五度 · 升号方向 ♯</span>
        </div>
        <div className="fi-keys">
          {KEY_TABLE.map((k) => (
            <button
              type="button"
              key={k.order}
              role="tab"
              aria-selected={k.order === order}
              className={`fi-key${k.order === order ? ' on' : ''}${k.type === 'none' ? ' none' : ''}`}
              disabled={locked}
              onClick={() => {
                setFrom(order);
                setOrder(k.order);
              }}
              title={`${k.name} 大调 · ${keySigText(k)}`}
            >
              <b>{k.name}</b>
              <em>{k.count ? `${k.count}${k.type === 'sharp' ? '♯' : '♭'}` : '—'}</em>
            </button>
          ))}
        </div>
      </div>

      <div className="fi-main">
        <div className="fi-staff">
          <StaffSVG clef="treble" notes={[]} keySig={sig} keySigHot={sig ? added.length - 1 : undefined} />
          <p className="fi-caption">
            <b>
              {row.name} 大调 · {keySigText(row)}
            </b>
            <span>关系小调 {row.minor}</span>
          </p>
        </div>

        <div className="fi-scale" aria-label={`${row.name} 大调的七个音级`}>
          {scale.map((name, i) => (
            <span key={`${name}-${i}`} className={`fi-deg${name === newest ? ' hot' : ''}`}>
              <b>{name}</b>
              <i>{DEGREE_NAMES[i]}</i>
            </span>
          ))}
        </div>

        <div className="fi-side">
          <p className="fi-step">{stepText}</p>
          <p className="fi-note">{noteText}</p>
          <div className="fi-move">
            <button type="button" className="q-btn" disabled={locked || order <= -7} onClick={() => pick(order - 1)}>
              ← 多一个降号
            </button>
            <button type="button" className="q-btn" disabled={locked || order >= 7} onClick={() => pick(order + 1)}>
              多一个升号 →
            </button>
          </div>
          <p className="fi-jump">
            <button type="button" className="fi-link" disabled={locked || order === 0} onClick={() => pick(0)}>
              ↺ 回到 C
            </button>
            <span>五度圈的原点，两边各 7 格</span>
          </p>
        </div>
      </div>

      <div className="fi-actions">
        <button type="button" className="q-btn primary" disabled={locked} onClick={playScale}>
          {playing >= 0 ? '听音阶…' : '听这个调的音阶'}
        </button>
        <span className="fi-hint">每走一格只多一个记号，所以调号能排成一条线；半音平移则会一次跳好几个（见下面第 04 段）。</span>
      </div>
    </div>
  );
}
