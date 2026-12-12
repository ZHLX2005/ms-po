// 调号识别分步舞台：回答「怎么从谱号后面那串升降号认出调名」。
//
// 四步走：数类型与数量 → 定位关键记号（升号看最后一个；降号看倒数第二个，
// 只有 1 个降号是特例 F）→ 在钢琴上推主音（升号 +半音；降号倒数第二个即主音）
// → 读出调名与关系小调。谱面用 keySigHot 点亮关键记号，钢琴用 marks 点亮
// 「关键记号键（灰）」与「主音键（陶土）」，每一步都能听见。
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  KEY_TABLE,
  SHARP_ORDER,
  FLAT_ORDER,
  accidentalNames,
  degreeCells,
  keySigOf,
  keySigText,
  markMapOfRow,
  type KeyRow,
} from '../../../../components/theory/keytable';
import type { MarkMap } from '../../../../components/piano';
import type { StageApi } from '../../types';
import StaffSVG from '../stage/StaffSVG';

type SigType = 'sharp' | 'flat';

const STEP_META = [
  { title: '数：几个什么号', short: '数记号' },
  { title: '找：关键记号在哪', short: '找记号' },
  { title: '推：主音是哪个键', short: '推主音' },
  { title: '读：这是什么调', short: '读调名' },
] as const;

function rowOf(type: SigType, count: number): KeyRow {
  if (count === 0) return KEY_TABLE[7]!; // C 大调：没有升降号
  return KEY_TABLE.find((k) => k.type === type && k.count === count) ?? KEY_TABLE[7]!;
}

/** 关键记号的全部派生信息：谱面 hot 下标、顺序条 chip 下标、钢琴 guide 键与讲解文案。 */
function deriveKey(row: KeyRow, rootMidi: number, names: string[]) {
  if (row.type === 'sharp') {
    const last = names[row.count - 1]!;
    return {
      hot: row.count - 1,
      chip: row.count - 1,
      guideMidi: rootMidi - 1, // 导音就在主音下方半音（同一八度）
      guideName: last,
      guideRole: '最后一个升号 · 导音（第 7 级）',
      locate: `升号按 F C G D A E B 的顺序加，第 ${row.count} 个是 ${last}——它就是「最后一个升号」。`,
      derive: `把 ${last} 再升高半音（${last} → ${row.name}），得到的键就是主音 do。`,
      result: `${row.name} 大调：最后一个升号 ${last} 往上半音就是主音。`,
    };
  }
  if (row.type === 'flat') {
    if (row.count === 1) {
      return {
        hot: 0,
        chip: 0,
        guideMidi: rootMidi + 5, // B♭4 = F4 + 纯四度
        guideName: names[0]!,
        guideRole: '唯一的降号 · 特例',
        locate: '降号按 B E A D G C F 的顺序加；只有 1 个降号时，它就是 B♭。',
        derive: '这是降号调里唯一的特例：不用数「倒数第二个」，直接记住 1 个降号 = F 大调。',
        result: '1 个降号（B♭）是特例：F 大调，关系小调 Dm。',
      };
    }
    const tonicFlat = names[row.count - 2]!;
    const lastFlat = names[row.count - 1]!;
    return {
      hot: row.count - 2, // 倒数第二个（0 起下标 = count - 2）
      chip: row.count - 2,
      guideMidi: rootMidi + 5, // 最后一个降号是第 4 级，主音上方纯四度
      guideName: lastFlat,
      guideRole: `最后一个降号 · 第 4 级`,
      locate: `第 ${row.count - 1} 个降号（倒数第二个）是 ${tonicFlat}；最后一个是 ${lastFlat}，只作参照。`,
      derive: `倒数第二个降号 ${tonicFlat} 本身就是主音 do，不用再往上推。`,
      result: `${row.name} 大调：倒数第二个降号 ${tonicFlat} 就是主音。`,
    };
  }
  return {
    hot: undefined as number | undefined,
    chip: -1,
    guideMidi: null as number | null,
    guideName: '',
    guideRole: '',
    locate: '没有升降号：七个音全部落在白键上。',
    derive: '没有关键记号要找，主音就是 C。',
    result: 'C 大调：没有升降号，关系小调 Am。',
  };
}

export default function KeyRecognitionStage({ api, locked = false }: { api: StageApi; locked?: boolean }) {
  // 默认停在「1 个降号」：这正是「降就是一个？升呢？」的入口，旁边放 1 升 / 1 降对比卡。
  const [type, setType] = useState<SigType>('flat');
  const [count, setCount] = useState(1);
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(false);

  const row = rowOf(type, count);
  const sig = keySigOf(row);
  const names = accidentalNames(row);
  const rootMidi = 60 + row.pc;
  const key = deriveKey(row, rootMidi, names);

  const apiRef = useRef(api);
  apiRef.current = api;
  const setMarks = api.setMarks;
  const setMarksRef = useRef(setMarks);
  setMarksRef.current = setMarks;
  const timers = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const t of timers.current) window.clearTimeout(t);
    timers.current = [];
  }, []);

  // 卸载时把钢琴批注清掉，避免残留到别的舞台
  useEffect(() => () => setMarksRef.current({}), []);

  // 钢琴批注随步骤变化：0/1 步看七个音级；2 步只看关键记号键；3/4 步关键键 + 主音键。
  // 依赖只放 row / step：派生对象每次渲染都是新引用，放进依赖会让 effect 反复跑。
  useEffect(() => {
    const derived = deriveKey(row, 60 + row.pc, accidentalNames(row));
    let marks: MarkMap;
    if (step <= 1) {
      marks = markMapOfRow(row);
    } else if (step === 2) {
      marks = derived.guideMidi != null
        ? { [derived.guideMidi]: { tone: 'guide', dot: true, label: derived.guideName, sub: derived.guideRole } }
        : {};
    } else {
      marks = {};
      if (derived.guideMidi != null) {
        marks[derived.guideMidi] = { tone: 'guide', dot: true, label: derived.guideName, sub: derived.guideRole };
      }
      marks[60 + row.pc] = { tone: 'root', dot: true, label: row.name, sub: '主音 do' };
    }
    setMarks(marks);
  }, [row, step, setMarks]);

  // 进入第 3 步：先听关键记号键，再听主音（升号是半音关系，降号是主音本身）
  // 进入第 4 步：主和弦 do–mi–sol
  useEffect(() => {
    clearTimers();
    if (step === 3 && key.guideMidi != null) {
      apiRef.current.playNote(key.guideMidi, { ms: 620, velocity: 0.85 });
      timers.current.push(
        window.setTimeout(() => apiRef.current.playNote(rootMidi, { ms: 950, velocity: 0.85 }), 430),
      );
    }
    if (step === 4) {
      const cells = degreeCells(row);
      [0, 2, 4].forEach((i) => {
        const cell = cells[i];
        if (cell) {
          timers.current.push(
            window.setTimeout(() => apiRef.current.playNote(cell.midi, { ms: 1150, velocity: 0.8 }), i * 70),
          );
        }
      });
    }
    return clearTimers;
    // key / rootMidi 都由 row 派生，依赖 row 即可；step 变化触发
  }, [step, row]);

  // 自动演示：每 1.5s 推进一步，到第 4 步停
  useEffect(() => {
    if (!auto) return undefined;
    if (step >= 4) {
      setAuto(false);
      return undefined;
    }
    const t = window.setTimeout(() => setStep((s) => Math.min(4, s + 1)), 1500);
    return () => window.clearTimeout(t);
  }, [auto, step]);

  const pick = (nextType: SigType, nextCount: number) => {
    if (locked) return;
    setAuto(false);
    setType(nextType);
    setCount(nextCount);
    setStep(0);
  };

  const next = () => {
    if (locked) return;
    setAuto(false);
    setStep((s) => Math.min(4, s + 1));
  };
  const prev = () => {
    if (locked) return;
    setAuto(false);
    setStep((s) => Math.max(0, s - 1));
  };
  const restart = () => {
    if (locked) return;
    setAuto(false);
    setStep(0);
  };
  const toggleAuto = () => {
    if (locked) return;
    if (auto) {
      setAuto(false);
      return;
    }
    if (step >= 4) setStep(0);
    setAuto(true);
  };

  const isSharpOne = type === 'sharp' && count === 1;
  const isFlatOne = type === 'flat' && count === 1;

  /** 每一步展开的讲解；step=0 时给一句总起。 */
  const descFor = (n: number): string => {
    if (n === 1) {
      if (row.type === 'none') return '没有升降号，七个音全部在白键上，这是 C 大调。';
      return `这是 ${row.count} 个${row.type === 'sharp' ? '升' : '降'}号，按固定顺序排列：${names.join(' ')}。`;
    }
    if (n === 2) return key.locate;
    if (n === 3) return key.derive;
    return key.result;
  };

  return (
    <div className={`kr-wrap${locked ? ' locked' : ''}`}>
      {/* 选择器：升 / 降分段 + 数量 0–7；14 个调号都能选，直接破除「降号只有一个」的误解 */}
      <div className="kr-pick">
        <div className="kr-seg" role="tablist" aria-label="调号类型">
          <button
            type="button"
            role="tab"
            aria-selected={count !== 0 && type === 'sharp'}
            className={count !== 0 && type === 'sharp' ? 'on' : ''}
            disabled={locked}
            onClick={() => pick('sharp', count === 0 ? 1 : count)}
          >
            ♯ 升号调
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={count !== 0 && type === 'flat'}
            className={count !== 0 && type === 'flat' ? 'on' : ''}
            disabled={locked}
            onClick={() => pick('flat', count === 0 ? 1 : count)}
          >
            ♭ 降号调
          </button>
        </div>
        <div className="kr-counts" aria-label="升降号数量">
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <button
              type="button"
              key={n}
              className={count === n ? 'on' : ''}
              disabled={locked}
              onClick={() => pick(type, n)}
              title={`${n} 个${type === 'sharp' ? '升' : '降'}号`}
            >
              {n}
            </button>
          ))}
          <button type="button" className={count === 0 ? 'on' : ''} disabled={locked} onClick={() => pick(type, 0)} title="没有升降号">
            C
          </button>
        </div>
      </div>

      {/* 入门对比：1 个升号 vs 1 个降号，直接回答「降就是一个？升呢？」 */}
      <div className="kr-compare">
        <button type="button" className={`kr-cmp${isSharpOne ? ' on' : ''}`} disabled={locked} onClick={() => pick('sharp', 1)}>
          <b>1 个升号</b>
          <span>F♯ → 往上半音</span>
          <em>G 大调</em>
        </button>
        <button type="button" className={`kr-cmp${isFlatOne ? ' on' : ''}`} disabled={locked} onClick={() => pick('flat', 1)}>
          <b>1 个降号</b>
          <span>特例：只有 B♭</span>
          <em>F 大调</em>
        </button>
        <p>
          降号不是只有一个：<b>1～7 个</b>都可能；只有 1 个降号时走 F 大调特例，2 个起看「倒数第二个降号」。
          升号 1～7 个都走「最后一个升号 + 半音」。
        </p>
      </div>

      <div className="kr-main">
        <div className="kr-staff">
          <StaffSVG clef="treble" notes={[]} keySig={sig} keySigHot={step >= 2 ? key.hot : undefined} />
          <div className="kr-order" aria-label="调号记号顺序">
            {names.length ? (
              names.map((n, i) => {
                const isKey = step >= 2 && i === key.chip;
                let tag = '';
                if (row.type === 'sharp') tag = i === row.count - 1 ? '最后一个' : '';
                else if (row.count === 1) tag = i === 0 ? '唯一' : '';
                else if (i === row.count - 2) tag = '倒数第二个';
                else if (i === row.count - 1) tag = '最后一个';
                return (
                  <span key={`${n}-${i}`} className={`kr-chip${isKey ? ' hot' : ''}`}>
                    <i>{i + 1}</i>
                    <b>{n}</b>
                    {tag ? <em>{tag}</em> : null}
                  </span>
                );
              })
            ) : (
              <p className="kr-order-none">没有升降号 · 七个音全在白键上</p>
            )}
          </div>
          <p className="kr-caption">
            <b>{row.name} 大调 · {keySigText(row)}</b>
            <span>
              关系小调 {row.minor}
              {step >= 4 ? ` · do = ${row.name}` : ''}
            </span>
          </p>
        </div>

        <div className="kr-panel">
          <ol className="kr-steps">
            {STEP_META.map((meta, i) => {
              const n = i + 1;
              const state = step === 0 ? 'idle' : step >= n ? (step === n ? 'on' : 'done') : 'todo';
              return (
                <li key={meta.title} className={`kr-step ${state}`}>
                  <span className="kr-dot">{step > n ? '✓' : n}</span>
                  <div className="kr-step-body">
                    <b>{meta.title}</b>
                    {step >= n ? <p>{descFor(n)}</p> : <p className="kr-step-short">{meta.short}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="kr-actions">
            <button type="button" className="q-btn" disabled={locked || step === 0} onClick={prev}>
              ← 上一步
            </button>
            <button type="button" className="q-btn primary" disabled={locked || step >= 4} onClick={next}>
              {step === 0 ? '开始识别' : '下一步 →'}
            </button>
            <button type="button" className="q-btn" disabled={locked} onClick={toggleAuto}>
              {auto ? '停止演示' : '自动演示'}
            </button>
            <button type="button" className="q-btn kr-reset" disabled={locked || step === 0} onClick={restart}>
              重置
            </button>
          </div>
        </div>
      </div>

      <div className="kr-rule">
        <p>
          <b>升号</b>最后一个升号 ↑ 半音 = 主音（F♯→G，C♯→D）
        </p>
        <p>
          <b>降号</b>倒数第二个降号 = 主音；只有 1 个降号时直接记 F 大调
        </p>
        <p className="kr-rule-order">
          顺序：升 <span>{SHARP_ORDER.join('')}</span> ｜ 降 <span>{FLAT_ORDER.join('')}</span>
        </p>
      </div>
    </div>
  );
}
