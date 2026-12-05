// 波形 / 包络：把「音色 = 谐波配方 + 包络」画成两条可比较的曲线。
// 曲线由 TIMBRES 的 partials / attack / decay / release 实时算出，不写死图片。
import { DEFAULT_TIMBRE, TIMBRES } from '../../../../components/piano/synth';
import { freqOf, noteName } from '../../../../components/theory/theory';

type Props = { timbreId?: string; midi: number };

function wavePath(partials: number[]): string {
  const pts: string[] = [];
  let max = 0.001;
  const samples = 260;
  const values: number[] = [];
  for (let s = 0; s <= samples; s++) {
    const x = (s / samples) * 2; // 两个周期
    let v = 0;
    partials.forEach((a, i) => {
      if (a) v += a * Math.sin(2 * Math.PI * (i + 1) * x);
    });
    values.push(v);
    max = Math.max(max, Math.abs(v));
  }
  values.forEach((v, s) => {
    const x = (s / samples) * 100;
    const y = 50 - (v / max) * 42;
    pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  });
  return `M${pts.join(' L')}`;
}

function envelopePath(t: { attack: number; decay: number; release: number }): string {
  const sustain = 0.18;
  const hold = 0.32;
  const total = Math.max(0.2, t.attack + t.decay + hold + t.release);
  const x = (v: number) => (v / total) * 100;
  const y = (g: number) => 92 - g * 76;
  return `M${[
    `0,${y(0)}`,
    `${x(t.attack)},${y(1)}`,
    `${x(t.attack + t.decay)},${y(sustain)}`,
    `${x(t.attack + t.decay + hold)},${y(sustain)}`,
    `${x(total)},${y(0)}`,
  ].join(' L')}`;
}

export default function WaveStage({ timbreId, midi }: Props) {
  const timbre = TIMBRES.find((t) => t.id === timbreId) ?? DEFAULT_TIMBRE;
  const base = freqOf(midi);
  return (
    <div className="wave-stage">
      <div className="wv-head">
        <b>{timbre.name}</b>
        <span>{noteName(midi)} · 基频 {base.toFixed(1)} Hz</span>
      </div>
      <div className="wv-grid">
        <div className="wv-card">
          <div className="wv-title">波形 · 谐波叠加后的形状</div>
          <svg className="wv-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-label={`${timbre.name} 波形`}>
            <line x1="0" y1="50" x2="100" y2="50" className="wv-axis" />
            <path d={wavePath(timbre.partials)} className="wv-line" />
          </svg>
          <div className="wv-foot"><span>0</span><span>1 个周期</span><span>2 个周期</span></div>
        </div>
        <div className="wv-card">
          <div className="wv-title">包络 · 音量随时间</div>
          <svg className="wv-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-label={`${timbre.name} 包络`}>
            <line x1="0" y1="92" x2="100" y2="92" className="wv-axis" />
            <path d={envelopePath(timbre)} className="wv-env" />
          </svg>
          <div className="wv-foot"><span>A {Math.round(timbre.attack * 1000)}ms</span><span>D {Math.round(timbre.decay * 1000)}ms</span><span>R {Math.round(timbre.release * 1000)}ms</span></div>
        </div>
      </div>
      <div className="ts-bars wv-bars">
        {timbre.partials.map((amp, i) => (
          <div className="ts-bar" key={i}>
            <span className="ts-k">{i + 1}×</span>
            <span className="ts-track"><i style={{ width: `${Math.min(100, Math.abs(amp) * 100)}%` }} /></span>
            <span className="ts-v">{(base * (i + 1)).toFixed(0)}</span>
          </div>
        ))}
      </div>
      <p className="ts-desc">{timbre.desc}</p>
    </div>
  );
}
