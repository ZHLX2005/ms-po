// 音色 / 频谱模块：把「声音怎么产生」摊开——基频、谐波、包络、频谱图。
import { useEffect, useMemo, useRef, useState } from 'react';
import { Note, Panel, Side, Stage, Stat, type PanelApi } from '../ui';
import { TIMBRES, synth, type Timbre } from '../audio/synth';
import { freqOf, noteName } from '../theory';

interface Props {
  api: PanelApi;
  timbre: Timbre;
  setTimbre: (t: Timbre) => void;
}

export default function TimbrePanel({ api, timbre, setTimbre }: Props) {
  const waveRef = useRef<HTMLCanvasElement | null>(null);
  const specRef = useRef<HTMLCanvasElement | null>(null);
  const [ab, setAb] = useState<Timbre | null>(null);
  const last = api.lastNote;

  const partials = timbre.partials;
  const setPartial = (i: number, v: number) => {
    const next = [...partials];
    next[i] = v;
    setTimbre({ ...timbre, id: 'custom', name: '自定义', desc: '自己拖出来的谐波配方。', partials: next });
  };

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const analyser = synth.getAnalyser();
      const wave = waveRef.current;
      const spec = specRef.current;
      if (wave && spec) {
        const wctx = wave.getContext('2d');
        const sctx = spec.getContext('2d');
        if (wctx && sctx) {
          const w = wave.width;
          const h = wave.height;
          wctx.clearRect(0, 0, w, h);
          sctx.clearRect(0, 0, w, h);
          wctx.strokeStyle = 'rgba(122,231,199,0.9)';
          sctx.fillStyle = 'rgba(255,176,92,0.55)';
          if (analyser) {
            const series = new Uint8Array(analyser.fftSize);
            analyser.getByteTimeDomainData(series);
            wctx.beginPath();
            for (let i = 0; i < series.length; i++) {
              const x = (i / series.length) * w;
              const y = h / 2 + ((series[i]! - 128) / 128) * (h / 2 - 6);
              if (i === 0) wctx.moveTo(x, y);
              else wctx.lineTo(x, y);
            }
            wctx.stroke();

            const bins = new Uint8Array(analyser.frequencyBinCount);
            analyser.getByteFrequencyData(bins);
            const bw = Math.max(1, w / 96);
            for (let i = 0; i < 96; i++) {
              const v = bins[Math.floor((i / 96) * 220)] ?? 0;
              const bh = (v / 255) * h;
              sctx.fillRect(i * bw, h - bh, bw * 0.82, bh);
            }
          } else {
            wctx.strokeStyle = 'rgba(255,255,255,0.12)';
            wctx.beginPath();
            wctx.moveTo(0, h / 2);
            wctx.lineTo(w, h / 2);
            wctx.stroke();
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const harmonicRows = useMemo(() => {
    const base = last ?? 60;
    return partials.map((amp, i) => ({
      n: i + 1,
      amp,
      hz: freqOf(base) * (i + 1),
    }));
  }, [last, partials]);

  return (
    <Panel>
      <Side kicker="06 · TIMBRE" title="音色 · 频率">
        <Note>{api.content['timbre.intro']}</Note>
        <div className="chips wrap">
          {TIMBRES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`chip${t.id === timbre.id ? ' on' : ''}`}
              onClick={() => setTimbre(t)}
              title={t.desc}
            >
              {t.name}
            </button>
          ))}
        </div>
        <div className="partials">
          {partials.map((amp, i) => (
            <label className="partial" key={i}>
              <span>{i + 1}×</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={amp}
                onChange={(e) => setPartial(i, Number(e.target.value))}
              />
              <b>{amp.toFixed(2)}</b>
            </label>
          ))}
        </div>
        <div className="row wrap">
          <button type="button" className="btn ghost" onClick={() => setAb(timbre)}>存为 A/B 对照</button>
          {ab ? <button type="button" className="btn ghost" onClick={() => setTimbre(ab)}>切回保存的音色</button> : null}
        </div>
        <Note>{api.content['timbre.theory']}</Note>
      </Side>

      <Stage>
        <div className="hero-row">
          <div className="hero">
            <div className="hero-k">最近一次按键</div>
            <div className="hero-v big">{last ? noteName(last) : '—'}</div>
            <div className="hero-formula">
              {last ? `基频 ${freqOf(last).toFixed(1)} Hz · MIDI ${last} · 周期 ${(1000 / freqOf(last)).toFixed(2)} ms` : '点一个键，看它的谐波'}
            </div>
          </div>
          <div className="stat-row">
            <Stat k="音色" v={timbre.name} sub={timbre.id === 'custom' ? '自定义' : '预设'} />
            <Stat k="攻击 / 衰减" v={`${timbre.attack.toFixed(2)}s / ${timbre.decay.toFixed(2)}s`} />
          </div>
        </div>

        <div className="scope-grid">
          <div className="scope">
            <div className="scope-title">波形（时域）</div>
            <canvas ref={waveRef} width={520} height={120} />
          </div>
          <div className="scope">
            <div className="scope-title">频谱（频域，前 96 个 bin）</div>
            <canvas ref={specRef} width={520} height={120} />
          </div>
        </div>

        <div className="harmonic-table">
          <div className="dt-head">
            <span>谐波</span><span>倍率</span><span>频率</span><span>振幅</span>
          </div>
          {harmonicRows.map((r) => (
            <div className="dt-row" key={r.n}>
              <span className="mono">{r.n}×</span>
              <span className="dim">{r.n === 1 ? '基频' : `${r.n} 倍`}</span>
              <span className="mono">{r.hz.toFixed(1)} Hz</span>
              <span className="amp-bar">
                <i style={{ width: `${Math.min(100, r.amp * 100)}%` }} />
              </span>
            </div>
          ))}
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={() => api.playNote(last ?? 60, { ms: 900 })}>再听一次</button>
          <button type="button" className="btn ghost" onClick={() => { setTimbre(TIMBRES[0]!); setAb(null); }}>恢复钢琴音色</button>
        </div>
        <p className="stage-desc">{timbre.desc}</p>
      </Stage>
    </Panel>
  );
}
