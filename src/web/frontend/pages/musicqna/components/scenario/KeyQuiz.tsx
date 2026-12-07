// 调号识别小测：只给谱号和调号，不给调名；在钢琴上点出主音。
//
// 这是组合场景里「反过来练」的一块：谱号决定坐标，调号决定七个音级，
// 琴键负责验证。答对后把识别规则原文摊开，错了可以继续试。
import { useEffect, useRef, useState } from 'react';
import { noteName, pcOf } from '../../../../components/theory/theory';
import { KEY_TABLE, keySigOf, recognition, tonicLabel, type KeyRow } from '../../../../components/theory/keytable';
import type { MarkMap } from '../../../../components/piano';
import type { Clef, StageApi } from '../../types';
import StaffSVG from '../stage/StaffSVG';

function pickRow(prev?: KeyRow): KeyRow {
  let row = KEY_TABLE[Math.floor(Math.random() * KEY_TABLE.length)]!;
  let guard = 0;
  while (prev && row.order === prev.order && guard < 20) {
    row = KEY_TABLE[Math.floor(Math.random() * KEY_TABLE.length)]!;
    guard += 1;
  }
  return row;
}

const CLEF_LABEL: Record<Clef, string> = { treble: '高音谱号', bass: '低音谱号' };

export default function KeyQuiz({ api, rounds = 5 }: { api: StageApi; rounds?: number }) {
  const total = Math.max(1, rounds);
  const [index, setIndex] = useState(0);
  const [row, setRow] = useState<KeyRow>(() => pickRow());
  const [clef, setClef] = useState<Clef>(() => (Math.random() < 0.5 ? 'treble' : 'bass'));
  const [feedback, setFeedback] = useState<'ok' | 'no' | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [right, setRight] = useState(0);
  const [done, setDone] = useState(false);

  const solved = useRef(false);
  const revealedRef = useRef(false);
  const apiRef = useRef(api);
  apiRef.current = api;
  const setMarks = api.setMarks;

  useEffect(() => {
    solved.current = false;
    revealedRef.current = false;
    setMarks({});
    setFeedback(null);
    setRevealed(false);
    if (done) {
      apiRef.current.setKeyHandler(null);
      return undefined;
    }
    apiRef.current.setKeyHandler((midi) => {
      if (solved.current || revealedRef.current) return;
      const ok = pcOf(midi) === row.pc;
      setFeedback(ok ? 'ok' : 'no');
      const marks: MarkMap = {
        [midi]: {
          tone: ok ? 'root' : 'accent',
          dot: true,
          label: noteName(midi),
          sub: ok ? `对 · ${row.name} 大调` : '再试',
        },
      };
      apiRef.current.setMarks(marks);
      if (ok) {
        solved.current = true;
        setRight((n) => n + 1);
      }
    });
    return () => apiRef.current.setKeyHandler(null);
  }, [row, done, setMarks]);

  const advance = () => {
    if (index + 1 >= total) {
      setDone(true);
      return;
    }
    setIndex((i) => i + 1);
    setRow((prev) => pickRow(prev));
    setClef(Math.random() < 0.5 ? 'treble' : 'bass');
  };

  const reveal = () => {
    revealedRef.current = true;
    setRevealed(true);
    const midi = 60 + row.pc;
    apiRef.current.setMarks({
      [midi]: { tone: 'root', dot: true, label: tonicLabel(row), sub: `${row.name} 大调主音` },
    });
  };

  const restart = () => {
    setDone(false);
    setIndex(0);
    setRight(0);
    setRow((prev) => pickRow(prev));
    setClef(Math.random() < 0.5 ? 'treble' : 'bass');
  };

  if (done) {
    return (
      <div className="keyquiz">
        <div className="keyquiz-done">
          <b>一轮结束 · {right} / {total}</b>
          <p>调号识别看两件事：升降号的类型与数量 → 主音。再走一轮可以换一批调。</p>
          <button type="button" className="q-btn primary" onClick={restart}>再来一轮</button>
        </div>
      </div>
    );
  }

  const rec = recognition(row);
  const sig = keySigOf(row);

  return (
    <div className="keyquiz">
      <div className="keyquiz-head">
        <span className="keyquiz-kicker">第 {index + 1} / {total} 题</span>
        <div className="keyquiz-chips">
          <span className="drill-chip">{CLEF_LABEL[clef]}</span>
          <span className="drill-chip">{row.type === 'none' ? '没有升降号' : `${row.count} 个${row.type === 'sharp' ? '升号' : '降号'}`}</span>
          <span className="drill-chip ok">正确 {right}</span>
        </div>
      </div>

      <div className="keyquiz-stage">
        <StaffSVG clef={clef} notes={[]} keySig={sig} />
        <p className="keyquiz-caption">
          只看谱号 + 调号：这是哪个调？<b>在钢琴上点出主音</b>（任意八度都算）。
        </p>
      </div>

      <div className={`keyquiz-feedback${feedback ? ` ${feedback}` : ''}`}>
        {feedback === 'ok' ? (
          <>
            <b>{rec.headline}</b>
            <span>{rec.detail}</span>
          </>
        ) : feedback === 'no' ? (
          <>
            <b>不是这个键。再数一遍：</b>
            <span>{row.type === 'sharp' ? '升号调看最后一个升号，往上半音。' : row.type === 'flat' ? '降号调看倒数第二个降号（只有 1 个降号时是 F）。' : '没有升降号，七个音全在白键上。'}</span>
          </>
        ) : (
          <>
            <b>先认升降号，再找主音。</b>
            <span>升号顺序 F C G D A E B；降号顺序正好倒过来。点错可以继续试。</span>
          </>
        )}
      </div>

      <div className="keyquiz-actions">
        {revealed ? <span className="keyquiz-answer">答案：{row.name} 大调（主音 {tonicLabel(row)}）</span> : null}
        {!revealed && feedback !== 'ok' ? (
          <button type="button" className="q-btn" onClick={reveal}>看答案</button>
        ) : null}
        {revealed || feedback === 'ok' ? (
          <button type="button" className="q-btn primary" onClick={advance}>
            {index + 1 >= total ? '看成绩' : '下一题'}
          </button>
        ) : null}
      </div>
    </div>
  );
}