// 验证模块：四种题型轮流考，答案要么在钢琴上点，要么在选项里选；当场判分。
import { useCallback, useEffect, useState } from 'react';
import { Note, Panel, Side, Stage, Stat, type PanelApi } from '../ui';
import {
  CHORDS, SCALES, chordTones, INTERVALS, intervalBySemis, isBlackPc, midiAt, noteName, pcOf, pitchClassName,
} from '../theory';

const MAJOR = SCALES.find((s) => s.id === 'major')!;
const QUIZ_TYPES = ['note', 'degree', 'interval', 'chord'] as const;
type QuizType = (typeof QUIZ_TYPES)[number];
const TYPE_LABEL: Record<QuizType, string> = {
  note: '找音名',
  degree: '找级数',
  interval: '听音程',
  chord: '听和弦性质',
};

type Question =
  | { type: 'note'; pc: number; label: string }
  | { type: 'degree'; rootPc: number; degIdx: number; targetPc: number; degree: string }
  | { type: 'interval'; root: number; semis: number; options: number[] }
  | { type: 'chord'; rootPc: number; chordId: string; options: string[] };

const QUIZ_CHORDS = ['maj', 'min', 'dim', 'aug', 'maj7', 'min7', 'dom7', 'm7b5'];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

export default function QuizPanel({ api }: { api: PanelApi }) {
  const [turn, setTurn] = useState(0);
  const [q, setQ] = useState<Question | null>(null);
  const [phase, setPhase] = useState<'asking' | 'right' | 'wrong'>('asking');
  const [score, setScore] = useState(() => Number(localStorage.getItem('ms-po.quiz.score') || 0));
  const [total, setTotal] = useState(() => Number(localStorage.getItem('ms-po.quiz.total') || 0));
  const [streak, setStreak] = useState(0);
  const [msg, setMsg] = useState('');

  const next = useCallback(() => {
    const type = QUIZ_TYPES[turn % QUIZ_TYPES.length]!;
    setTurn((t) => t + 1);
    setPhase('asking');
    setMsg('');
    if (type === 'note') {
      const pc = Math.floor(Math.random() * 12);
      setQ({ type, pc, label: pitchClassName(pc, isBlackPc(pc)) });
    } else if (type === 'degree') {
      const rootPc = Math.floor(Math.random() * 12);
      const degIdx = Math.floor(Math.random() * 7);
      const targetPc = (rootPc + MAJOR.intervals[degIdx]!) % 12;
      setQ({ type, rootPc, degIdx, targetPc, degree: MAJOR.degrees[degIdx]! });
    } else if (type === 'interval') {
      const root = 48 + Math.floor(Math.random() * 20);
      const semis = 1 + Math.floor(Math.random() * 12);
      const correct = intervalBySemis(semis);
      const others = INTERVALS.filter((i) => i.semis !== correct.semis).sort(() => Math.random() - 0.5).slice(0, 3);
      setQ({ type, root, semis, options: [correct.semis, ...others.map((o) => o.semis)].sort(() => Math.random() - 0.5) });
      api.playNote(root, { ms: 650 });
      window.setTimeout(() => api.playNote(root + semis, { ms: 650 }), 620);
    } else {
      const rootPc = Math.floor(Math.random() * 12);
      const chordId = pick(QUIZ_CHORDS);
      const others = QUIZ_CHORDS.filter((id) => id !== chordId).sort(() => Math.random() - 0.5).slice(0, 3);
      setQ({ type, rootPc, chordId, options: [chordId, ...others].sort(() => Math.random() - 0.5) });
      const def = CHORDS.find((c) => c.id === chordId)!;
      chordTones(midiAt(rootPc, 3), def, 0).forEach((midi, i) => {
        window.setTimeout(() => api.playNote(midi, { ms: 900 }), i * 45);
      });
    }
  }, [api, turn]);

  useEffect(() => {
    next();
    return () => api.setKeyHandler(null);
    // 只在挂载时出第一题
  }, []);

  const grade = useCallback(
    (ok: boolean, text: string) => {
      setPhase(ok ? 'right' : 'wrong');
      setMsg(text);
      const t = total + 1;
      setTotal(t);
      localStorage.setItem('ms-po.quiz.total', String(t));
      if (ok) {
        const s = score + 1;
        setScore(s);
        localStorage.setItem('ms-po.quiz.score', String(s));
        setStreak((v) => v + 1);
      } else {
        setStreak(0);
      }
    },
    [score, total],
  );

  useEffect(() => {
    if (!q || (q.type !== 'note' && q.type !== 'degree') || phase !== 'asking') {
      api.setKeyHandler(null);
      return;
    }
    api.setKeyHandler((midi) => {
      if (q.type === 'note') {
        if (pcOf(midi) === q.pc) grade(true, `${noteName(midi)} ✓`);
        else grade(false, `你点的是 ${noteName(midi)}，要的是 ${q.label}`);
      } else {
        if (pcOf(midi) === q.targetPc) grade(true, `${q.degree} 级 = ${pitchClassName(q.targetPc)} ✓`);
        else grade(false, `你点的是 ${pitchClassName(pcOf(midi))}，${pitchClassName(q.rootPc)} 大调 ${q.degree} 级是 ${pitchClassName(q.targetPc)}`);
      }
    });
    return () => api.setKeyHandler(null);
  }, [api, grade, phase, q]);

  return (
    <Panel>
      <Side kicker="07 · CHECK" title="验证">
        <Note>{api.content['quiz.intro']}</Note>
        <div className="quiz-score">
          <Stat k="答对 / 总题" v={`${score} / ${total}`} sub={total ? `正确率 ${Math.round((score / total) * 100)}%` : '还没开始'} />
          <Stat k="连击" v={streak} />
        </div>
        <div className="quiz-type">
          <span className="kicker">本题型</span>
          <b>{q ? TYPE_LABEL[q.type] : '—'}</b>
        </div>
        <button type="button" className="btn" onClick={next}>下一题</button>
        <button type="button" className="btn ghost" onClick={() => { localStorage.removeItem('ms-po.quiz.score'); localStorage.removeItem('ms-po.quiz.total'); setScore(0); setTotal(0); setStreak(0); }}>清空成绩</button>
        <Note>点钢琴 / 选选项都算作答；答完点「下一题」继续。四种题型会轮换，避免只会一种。</Note>
      </Side>

      <Stage>
        <div className="quiz-board">
          {q?.type === 'note' && (
            <>
              <div className="hero-k">在钢琴上点出这个音</div>
              <div className="hero-v huge">{q.label}</div>
              <div className="hero-formula">任何一个八度都算对——音名对了就行。</div>
            </>
          )}
          {q?.type === 'degree' && (
            <>
              <div className="hero-k">在 {pitchClassName(q.rootPc)} 大调里，找到这个级数</div>
              <div className="hero-v huge">{q.degree} 级</div>
              <div className="hero-formula">目标音名：{pitchClassName(q.targetPc)}（先想公式，再点键）</div>
            </>
          )}
          {q?.type === 'interval' && (
            <>
              <div className="hero-k">刚听到的这个音程是？</div>
              <div className="hero-v big">两个音</div>
              <div className="hero-formula">{noteName(q.root)} 起，间隔 {q.semis} 个半音</div>
              <div className="option-list">
                {q.options.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`option${phase !== 'asking' ? ' locked' : ''}${phase !== 'asking' && s === q.semis ? ' right' : ''}`}
                    onClick={() => {
                      if (phase !== 'asking') return;
                      const d = intervalBySemis(s);
                      const ok = s === q.semis;
                      grade(ok, ok ? `${d.name} ✓` : `不对，是 ${intervalBySemis(q.semis).name}`);
                    }}
                  >
                    <b>{intervalBySemis(s).name}</b>
                    <span>{s} 半音</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {q?.type === 'chord' && (
            <>
              <div className="hero-k">刚才这个和弦的性质是？</div>
              <div className="hero-v big">{pitchClassName(q.rootPc)} 上的四选一</div>
              <div className="option-list">
                {q.options.map((id) => {
                  const def = CHORDS.find((c) => c.id === id)!;
                  const okId = id === q.chordId;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`option${phase !== 'asking' ? ' locked' : ''}${phase !== 'asking' && okId ? ' right' : ''}`}
                      onClick={() => {
                        if (phase !== 'asking') return;
                        grade(okId, okId ? `${def.name} ✓` : `不对，是 ${CHORDS.find((c) => c.id === q.chordId)!.name}`);
                      }}
                    >
                      <b>{def.name}</b>
                      <span>{def.roles.join(' · ')}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {phase !== 'asking' && (
            <div className={`feedback ${phase}`}>
              {phase === 'right' ? '✓ 正确' : '✗ 再想想'}
              <span className="dim">{msg}</span>
            </div>
          )}
        </div>
        <div className="legend">
          <span className="dim">成绩存在本机 localStorage（换浏览器会重置）</span>
        </div>
      </Stage>
    </Panel>
  );
}
