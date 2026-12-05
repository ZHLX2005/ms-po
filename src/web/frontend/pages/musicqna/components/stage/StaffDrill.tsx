// 谱面听写：随机在五线谱上出一个音，用户在钢琴上点出它。
// 不靠选项、不靠音名标签——谱面位置与琴键位置必须自己对应起来。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { noteName, pcOf } from '../../../../components/theory/theory';
import { drillPool, stepOf } from '../../../../components/theory/staff';
import type { Clef, StageApi, StaffDrillSpec } from '../../types';
import StaffSVG from './StaffSVG';

type Prompt = { midi: number; clef: Clef };

function buildPrompts(spec: StaffDrillSpec): Prompt[] {
  const clefs: Clef[] = spec.clef === 'both' ? ['treble', 'bass'] : [spec.clef];
  const out: Prompt[] = [];
  for (const midi of drillPool(spec)) {
    for (const clef of clefs) {
      const step = stepOf(midi, clef);
      if (step >= -2 && step <= 10) out.push({ midi, clef });
    }
  }
  return out.length ? out : [{ midi: 60, clef: 'treble' }];
}

export default function StaffDrill({ spec, api }: { spec: StaffDrillSpec; api: StageApi }) {
  const prompts = useMemo(() => buildPrompts(spec), [spec]);
  const [prompt, setPrompt] = useState<Prompt>(() => prompts[Math.floor(Math.random() * prompts.length)]!);
  const [round, setRound] = useState(0);
  const [stats, setStats] = useState({ right: 0, wrong: 0, streak: 0, best: 0 });
  const [feedback, setFeedback] = useState<'ok' | 'no' | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(false);

  const apiRef = useRef(api);
  apiRef.current = api;
  const promptRef = useRef(prompt);
  promptRef.current = prompt;
  const roundRef = useRef(round);
  roundRef.current = round;
  const doneRef = useRef(done);
  doneRef.current = done;
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const nextPrompt = useCallback(() => {
    clearTimer();
    const cur = promptRef.current;
    const candidates = prompts.filter((p) => !(p.midi === cur.midi && p.clef === cur.clef));
    const pool = candidates.length ? candidates : prompts;
    const next = pool[Math.floor(Math.random() * pool.length)]!;
    promptRef.current = next;
    setPrompt(next);
    setFeedback(null);
    setRevealed(false);
    apiRef.current.setMarks({});
  }, [prompts]);

  useEffect(() => {
    apiRef.current.setMarks({});
    apiRef.current.setKeyHandler((midi) => {
      if (doneRef.current) return;
      const target = promptRef.current;
      if (pcOf(midi) === pcOf(target.midi)) {
        setFeedback('ok');
        setStats((s) => {
          const streak = s.streak + 1;
          return { right: s.right + 1, wrong: s.wrong, streak, best: Math.max(s.best, streak) };
        });
        const finished = spec.rounds ? roundRef.current + 1 >= spec.rounds : false;
        clearTimer();
        timerRef.current = window.setTimeout(() => {
          if (finished) {
            setDone(true);
            setRound(roundRef.current + 1);
            apiRef.current.setMarks({});
          } else {
            setRound(roundRef.current + 1);
            nextPrompt();
          }
        }, 820);
      } else {
        setFeedback('no');
        setStats((s) => ({ right: s.right, wrong: s.wrong + 1, streak: 0, best: s.best }));
        clearTimer();
        timerRef.current = window.setTimeout(() => setFeedback(null), 700);
      }
    });
    return () => {
      clearTimer();
      apiRef.current.setKeyHandler(null);
    };
    // 只注册一次：目标通过 promptRef 读取，避免每次换题都重装监听
  }, [spec.rounds]);

  const reveal = () => {
    setRevealed(true);
    apiRef.current.setMarks({
      [prompt.midi]: { tone: 'accent', dot: true, label: noteName(prompt.midi), sub: '答案' },
    });
  };

  const restart = () => {
    setStats({ right: 0, wrong: 0, streak: 0, best: 0 });
    setRound(0);
    setDone(false);
    setFeedback(null);
    setRevealed(false);
    nextPrompt();
  };

  const total = spec.rounds && spec.rounds > 0 ? ` / ${spec.rounds}` : '';
  const accuracy = stats.right + stats.wrong > 0 ? Math.round((stats.right / (stats.right + stats.wrong)) * 100) : 100;

  return (
    <div className={`drill${feedback ? ` drill-${feedback}` : ''}`}>
      <div className="drill-head">
        <div className="drill-kicker">
          谱面听写 · {prompt.clef === 'treble' ? '高音谱号' : '低音谱号'}
        </div>
        <div className="drill-stats">
          <span className="drill-chip">第 {round + 1}{total} 题</span>
          <span className="drill-chip ok">✓ {stats.right}</span>
          <span className="drill-chip no">✗ {stats.wrong}</span>
          <span className="drill-chip streak">连对 {stats.streak}</span>
          <span className="drill-chip">正确率 {accuracy}%</span>
        </div>
      </div>

      {done ? (
        <div className="drill-done">
          <b>这一轮完成：{stats.right} 对 {stats.wrong} 错，最高连对 {stats.best}</b>
          <p>正确率 {accuracy}% · 每道题都可以在谱面与琴键之间来回对照。</p>
          <button type="button" className="q-btn primary" onClick={restart}>再来一轮</button>
        </div>
      ) : (
        <>
          <div className="drill-stage">
            <StaffSVG clef={prompt.clef} notes={[{ midi: prompt.midi, active: true }]} showLabels={false} />
            {revealed && (
              <div className="drill-answer">
                答案：{noteName(prompt.midi)} · MIDI {prompt.midi}
              </div>
            )}
          </div>
          <div className="drill-foot">
            <span className="drill-tip">在下面钢琴上点出这个音 · 任意八度都算</span>
            <button type="button" className="q-btn" onClick={reveal} disabled={revealed}>提示</button>
            <button type="button" className="q-btn" onClick={nextPrompt}>换一题</button>
          </div>
        </>
      )}

      <div className={`quiz-box drill-feedback ${feedback ?? ''}`}>
        <span className="quiz-kicker">{feedback === 'ok' ? '正确' : feedback === 'no' ? '再试一次' : '看谱 → 找键'}</span>
        <b>
          {feedback === 'ok'
            ? `对：${noteName(prompt.midi)}，谱面位置和琴键对上了。`
            : feedback === 'no'
              ? '不对：先看它在第几线 / 第几间，再往下推。'
              : '先别急着点：确认谱号，再从底线开始数线和间。'}
        </b>
      </div>
    </div>
  );
}
