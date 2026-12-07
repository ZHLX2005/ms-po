// 问题页编排：题目 → 自动演示/手动播放 → 钢琴批注 → 谱面/对比/节奏网格。
// 所有问题共用这一套引擎；题目只提供步骤数据和视觉类型。
import { useEffect, useRef, useState } from 'react';
import { noteName, pcOf } from '../../../components/theory/theory';
import { TIMBRES } from '../../../components/piano/synth';
import type { StageApi, DemoStep, QuestionSpec } from '../types';
import type { MarkMap as PianoMarks } from '../../../components/piano';
import ScoreRoll from './stage/ScoreRoll';
import CompareStage from './stage/CompareStage';
import RhythmStage from './stage/RhythmStage';
import TimbreBars from './stage/TimbreBars';
import WaveStage from './stage/WaveStage';
import StaffStage from './stage/StaffStage';
import StaffMap from './stage/StaffMap';
import StaffDrill from './stage/StaffDrill';
import KeySigStage from './stage/KeySigStage';
import ScenarioView from './scenario/ScenarioView';

function marksOfStep(step: DemoStep): PianoMarks {
  const marks: PianoMarks = {};
  step.notes.forEach((n, i) => {
    const tone = n.tone ?? (n.role === 'R' ? 'root' : i === 0 ? 'root' : 'tone');
    marks[n.midi] = {
      tone,
      dot: true,
      label: n.label ?? n.role,
      sub: noteName(n.midi),
    };
  });
  return marks;
}

function overviewMarks(q: QuestionSpec): PianoMarks {
  const marks: PianoMarks = {};
  q.steps.forEach((step) => step.notes.forEach((n) => {
    if (marks[n.midi]) return;
    marks[n.midi] = { tone: n.tone ?? (n.role === 'R' ? 'root' : 'tone'), dot: true, label: n.role, sub: noteName(n.midi) };
  }));
  return marks;
}

function mergedMarks(q: QuestionSpec, step: DemoStep): PianoMarks {
  const marks = overviewMarks(q);
  for (const midi of Object.keys(marks)) {
    const key = Number(midi);
    marks[key] = { ...marks[key], tone: 'dim' };
  }
  return { ...marks, ...marksOfStep(step) };
}

function stepTimbre(step: DemoStep | undefined) {
  if (!step?.timbreId) return undefined;
  return TIMBRES.find((t) => t.id === step.timbreId);
}

export default function QuestionView({ question, api }: { question: QuestionSpec; api: StageApi }) {
  const [current, setCurrent] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [auto, setAuto] = useState(!question.quiz);
  const [feedback, setFeedback] = useState<'ok' | 'no' | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  const q = question;
  const hasSteps = q.steps.length > 0;
  const isDrill = q.visual === 'staffDrill' && !!q.drill;
  const isScenario = q.visual === 'scenario' && !!q.scenario;
  /** 只有含 keySig 块的场景会在挂载时自己铺批注；小测是懒挂载，roll/compare 不碰钢琴。
   *  其余场景交给父级清空，避免把上一页的批注带进来。 */
  const scenarioOwnsPiano = !!q.scenario?.blocks.some((block) => block.kind === 'keySig');
  const ownsPiano = q.visual === 'keySig' || scenarioOwnsPiano;
  const currentStep = q.steps[current];

  useEffect(() => {
    setPlaying(false);
    setCurrent(-1);
    setFeedback(null);
    // 舞台自己管钢琴时（调号单题 / 含 keySig 块的场景），父级既不清批注也不清按键回调——
    // 子组件的 effect 先跑、父级的后跑，父级再清一次会把舞台刚设好的状态覆盖掉。
    // 不含 keySig 的场景（如和弦）走普通分支，由父级把上一页的批注清空。
    if (!isDrill && !ownsPiano) apiRef.current.setKeyHandler(null);
    if (isDrill) {
      apiRef.current.setMarks({});
      return undefined;
    }
    if (ownsPiano) return undefined;
    apiRef.current.setMarks(overviewMarks(q));
    if (!q.quiz && auto && q.steps.length) {
      const timer = window.setTimeout(() => {
        setCurrent(0);
        setPlaying(true);
      }, 320);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [q, auto, isDrill, ownsPiano]);

  useEffect(() => {
    if (!playing) return;
    const step = q.steps[current];
    if (!step) {
      setPlaying(false);
      return;
    }
    const apiNow = apiRef.current;
    apiNow.setMarks(mergedMarks(q, step));
    const timbre = stepTimbre(step);
    step.notes.forEach((n) => apiNow.playNote(n.midi, { ms: step.duration ?? 650, timbre }));
    const timer = window.setTimeout(() => {
      if (current + 1 < q.steps.length) setCurrent(current + 1);
      else setPlaying(false);
    }, (step.duration ?? 650) + 90);
    return () => window.clearTimeout(timer);
  }, [playing, current, q]);

  useEffect(() => {
    if (!q.quiz || isDrill) return undefined;
    apiRef.current.setKeyHandler((midi) => {
      const ok = pcOf(midi) === q.quiz!.expectedPc;
      setFeedback(ok ? 'ok' : 'no');
      apiRef.current.setMarks({
        [midi]: { tone: ok ? 'root' : 'accent', dot: true, label: noteName(midi), sub: ok ? '对' : '再试' },
      });
    });
    return () => apiRef.current.setKeyHandler(null);
  }, [q, isDrill]);

  /** 谱面点击 → 在钢琴上试听；这是「谱面 → 琴键」的快速映射。 */
  const pickFromStage = (midi: number) => {
    apiRef.current.playNote(midi, { ms: 900 });
  };

  /** 点步骤圆点：只试听这一步，不自动往下走。 */
  const preview = (index: number) => {
    const step = q.steps[index];
    if (!step) return;
    setPlaying(false);
    setCurrent(index);
    const apiNow = apiRef.current;
    apiNow.setMarks(mergedMarks(q, step));
    const timbre = stepTimbre(step);
    step.notes.forEach((n) => apiNow.playNote(n.midi, { ms: step.duration ?? 650, timbre }));
  };

  /** 播放 / 暂停：从当前步骤接着放；已在末尾则从头再来。 */
  const play = () => {
    if (!hasSteps) return;
    if (playing) {
      setPlaying(false);
      return;
    }
    if (current < 0 || current >= q.steps.length - 1) setCurrent(0);
    setPlaying(true);
  };

  const replay = () => {
    if (!hasSteps) return;
    setCurrent(-1);
    setPlaying(false);
    window.setTimeout(() => {
      setCurrent(0);
      setPlaying(true);
    }, 0);
  };

  return (
    <div className="q-view" key={q.slug}>
      <div className="q-head">
        <h1 className="q-prompt">{q.prompt}</h1>
        {q.hint && <p className="q-hint">{q.hint}</p>}
        <div className="q-meta">
          <span className="q-meta-tags">{q.tags.map((t) => <b key={t}>{t}</b>)}</span>
          {!q.quiz && !isDrill && hasSteps && (
            <span className="q-controls">
              <button type="button" className="q-btn primary" onClick={play}>
                {playing ? '暂停' : '播放'}
              </button>
              <button type="button" className="q-btn" onClick={replay}>重播</button>
              <label className="q-auto">
                <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
                自动演示
              </label>
            </span>
          )}
          {q.quiz && !isDrill && <span className="q-quiz-note">点钢琴作答 · 任意八度都算</span>}
          {isDrill && <span className="q-quiz-note">随机出题 · 点琴作答 · 连对有统计</span>}
        </div>
      </div>

      <div className="q-intro">{q.intro}</div>

      {q.compare && <CompareStage question={q} current={current} />}
      {q.grid && <RhythmStage question={q} current={current} />}
      {q.visual === 'roll' && hasSteps && <ScoreRoll question={q} current={current} />}
      {q.visual === 'explain' && hasSteps && <TimbreBars timbreId={currentStep?.timbreId} midi={currentStep?.notes[0]?.midi ?? 60} />}
      {q.visual === 'wave' && hasSteps && <WaveStage timbreId={currentStep?.timbreId} midi={currentStep?.notes[0]?.midi ?? 60} />}
      {q.visual === 'staff' && <StaffStage question={q} current={current} onPick={pickFromStage} />}
      {q.visual === 'keySig' && <KeySigStage api={api} />}
      {isScenario && <ScenarioView question={q} api={api} />}
      {q.visual === 'staffMap' && <StaffMap onPick={pickFromStage} activeMidi={currentStep?.notes[0]?.midi ?? null} />}
      {isDrill && <StaffDrill spec={q.drill!} api={api} />}

      {q.quiz && !isDrill && (
        <div className={`quiz-box ${feedback ?? ''}`}>
          <span className="quiz-kicker">{q.quiz.staff ? '看点谱，在钢琴上找键' : '在钢琴上点出答案'}</span>
          <b>{feedback === 'ok' ? q.quiz.success : feedback === 'no' ? q.quiz.fail : '先听提示，再点键；点错可以继续试。'}</b>
        </div>
      )}

      {!q.quiz && hasSteps && (
        <div className="q-live">
          <div className="q-live-top">
            <span className="q-live-label">{currentStep?.label ?? '准备演示'}</span>
            <span className="q-live-count">{current >= 0 ? `${current + 1} / ${q.steps.length}` : `${q.steps.length} 步`}</span>
          </div>
          <p>{currentStep?.detail ?? '点播放开始；点下方数字可单独试听该步，不会自动往下走。'}</p>
          <div className="q-steps">
            {q.steps.map((step, i) => (
              <button
                type="button"
                key={`${step.label}-${i}`}
                className={`q-step-dot${i === current ? ' on' : ''}`}
                onClick={() => preview(i)}
                title={step.label}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="q-facts">
        {q.facts.map((f) => <p key={f}>{f}</p>)}
      </div>
    </div>
  );
}
