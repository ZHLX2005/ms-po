// 谱面渲染：把问题里的步骤自动排成一张「钢琴卷帘」。
// 不改数据就能得到一张可点步骤、可看音区与对比的谱子。
import type { CSSProperties } from 'react';
import { isBlackPc, noteName, pcOf } from '../../../../components/theory/theory';
import type { QuestionSpec } from '../../types';

export default function ScoreRoll({ question, current }: { question: QuestionSpec; current: number }) {
  const steps = question.steps;
  const notes = steps.flatMap((step, si) => step.notes.map((n) => ({ ...n, si })));
  if (!notes.length) return <div className="score-empty">这道题没有自动生成的谱面；请在钢琴上作答。</div>;

  const lo = Math.min(...notes.map((n) => n.midi));
  const hi = Math.max(...notes.map((n) => n.midi));
  const span = Math.max(1, hi - lo);
  const stepW = 100 / Math.max(1, steps.length);

  return (
    <div className="score">
      <div className="score-meta">
        <span>自动生成的谱面</span>
        <span className="score-range">{noteName(lo)} – {noteName(hi)}</span>
      </div>
      <div className="score-plot">
        {notes.map((n, i) => {
          const tone = n.tone ?? (isBlackPc(pcOf(n.midi)) ? 'accent' : 'tone');
          const style: CSSProperties = {
            left: `${n.si * stepW}%`,
            width: `${Math.max(0.6, stepW - 0.35)}%`,
            bottom: `${((n.midi - lo) / span) * 82 + 4}%`,
          };
          return (
            <div
              key={`${n.si}-${n.midi}-${i}`}
              className={`score-note tone-${tone}${n.si === current ? ' current' : ''}`}
              style={style}
              title={`${n.label ?? n.role ?? ''} ${noteName(n.midi)}`}
            />
          );
        })}
        {steps.map((step, si) => (
          <span
            key={`${step.label}-${si}`}
            className={`score-tick${si === current ? ' current' : ''}`}
            style={{ left: `${(si + 0.5) * stepW}%` }}
          />
        ))}
      </div>
      <div className="score-foot">
        {steps.map((step, si) => (
          <span key={`${step.label}-${si}`} className={si === current ? 'on' : ''} style={{ width: `${stepW}%` }}>
            {si + 1}
          </span>
        ))}
      </div>
    </div>
  );
}
