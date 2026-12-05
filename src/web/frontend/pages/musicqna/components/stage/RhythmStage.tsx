// 节奏渲染：可数、可看落点的网格；当前自动演示的格会亮起。
import type { QuestionSpec } from '../../types';

export default function RhythmStage({ question, current }: { question: QuestionSpec; current: number }) {
  const grid = question.grid;
  if (!grid) return null;
  const beat = question.steps[current]?.beat;
  const hitSet = new Set(grid.hits);

  return (
    <div className="rhythm-stage">
      <div className="rg-head">
        <span>{grid.caption ?? '节奏网格'}</span>
        <span className="rg-legend">
          <i className="rg-dot" /> 落点 <i className="rg-dot accent" /> 当前
        </span>
      </div>
      <div className="rg-grid" style={{ gridTemplateColumns: `repeat(${grid.cells}, minmax(0, 1fr))` }}>
        {Array.from({ length: grid.cells }, (_, i) => (
          <div
            key={i}
            className={`rg-cell${i % 4 === 0 ? ' beat' : ''}${hitSet.has(i) ? ' hit' : ''}${beat === i ? ' current' : ''}`}
          >
            <span>{i + 1}</span>
            {i % 4 === 0 && <b>{i / 4 + 1}</b>}
          </div>
        ))}
      </div>
      <div className="rg-foot">
        <span>每 4 格 = 一拍</span>
        <span>{question.steps.length} 个自动落点</span>
      </div>
    </div>
  );
}
