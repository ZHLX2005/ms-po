// 音色渲染：当前步骤对应音色的谐波条；用同一套坐标比较不同音色。
import { freqOf } from '../../../../components/theory/theory';
import { TIMBRES } from '../../../../components/piano/synth';

export default function TimbreBars({ timbreId, midi }: { timbreId?: string; midi: number }) {
  const timbre = TIMBRES.find((t) => t.id === timbreId);
  if (!timbre) return null;
  const max = Math.max(...timbre.partials, 0.01);
  return (
    <div className="timbre-stage">
      <div className="ts-head">
        <span>{timbre.name}</span>
        <span>{midi ? `${freqOf(midi).toFixed(1)} Hz 基频` : ''}</span>
      </div>
      <div className="ts-bars">
        {timbre.partials.map((amp, i) => (
          <div className="ts-bar" key={i}>
            <span className="ts-k">{i + 1}×</span>
            <span className="ts-track">
              <i style={{ width: `${(Math.abs(amp) / max) * 100}%` }} />
            </span>
            <span className="ts-v">{amp.toFixed(2)}</span>
          </div>
        ))}
      </div>
      <div className="ts-desc">{timbre.desc}</div>
      <div className="ts-freq">
        {timbre.partials.map((amp, i) => (amp ? <span key={i}>{(freqOf(midi) * (i + 1)).toFixed(0)} Hz</span> : null))}
      </div>
    </div>
  );
}
