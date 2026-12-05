// 对比渲染：A / B 两张卡片，当前自动演示的那一侧会亮起。
import { noteName } from '../../../../components/theory/theory';
import type { QuestionSpec } from '../../types';

export default function CompareStage({ question, current }: { question: QuestionSpec; current: number }) {
  const active = question.steps[current]?.side;
  const sides = question.compare ?? [];
  return (
    <div className="compare-stage">
      {sides.map((side, i) => {
        const key = i === 0 ? 'A' : 'B';
        return (
          <section key={key} className={`compare-card${active === key ? ' on' : ''}`}>
            <div className="cc-head">
              <span className="cc-side">{side.title}</span>
              {side.subtitle && <em>{side.subtitle}</em>}
            </div>
            <div className="cc-notes">
              {side.notes.map((n) => (
                <span key={`${key}-${n.midi}`} className={`cc-note tone-${n.tone ?? 'tone'}`}>
                  {noteName(n.midi)}
                  {n.role ? <b>{n.role}</b> : null}
                </span>
              ))}
            </div>
            <ul className="cc-lines">
              {side.lines.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
