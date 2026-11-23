// 音阶模块：把「主音 + 音阶公式」直接投影到 88 键上，并给级数、半音、演示。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chip, Field, Note, Panel, Side, Stage, Stat, type PanelApi } from '../ui';
import type { MarkMap } from '../components/Piano';
import {
  SCALES, degreeOfSemis, midiAt, noteName, pcOf, pitchClassName, scaleStepFormula,
} from '../theory';

const ROOTS = Array.from({ length: 12 }, (_, i) => i);

export default function ScalesPanel({ api }: { api: PanelApi }) {
  const [rootPc, setRootPc] = useState(0);
  const [scaleId, setScaleId] = useState('major');
  const [last, setLast] = useState<{ midi: number; semis: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const timers = useRef<number[]>([]);
  const scale = SCALES.find((s) => s.id === scaleId) ?? SCALES[0]!;

  const clearTimers = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const demo = useCallback(() => {
    clearTimers();
    setPlaying(true);
    const up = scale.intervals.map((i) => midiAt(rootPc, 3) + i);
    const down = [...up].reverse().slice(1);
    const seq = [...up, ...down, midiAt(rootPc, 4)];
    seq.forEach((midi, i) => {
      timers.current.push(
        window.setTimeout(() => {
          api.playNote(midi, { ms: 340, velocity: 0.9 });
          if (i === seq.length - 1) setPlaying(false);
        }, i * 330),
      );
    });
  }, [api, clearTimers, rootPc, scale.intervals]);

  const stop = useCallback(() => {
    clearTimers();
    setPlaying(false);
  }, [clearTimers]);

  const { marks, degreeRows } = useMemo(() => {
    const m: MarkMap = {};
    const rows = scale.intervals.map((semis, idx) => {
      const pc = (rootPc + semis) % 12;
      return {
        pc,
        degree: scale.degrees[idx] ?? String(idx + 1),
        semis,
        note: pitchClassName(pc),
        midi: midiAt(pc, 4),
      };
    });
    for (let midi = 21; midi <= 108; midi++) {
      const pc = pcOf(midi);
      const idx = scale.intervals.indexOf(((pc - rootPc) % 12 + 12) % 12);
      if (idx < 0) continue;
      const isRoot = idx === 0;
      const labeled = midi >= 36 && midi <= 84;
      m[midi] = {
        tone: isRoot ? 'root' : 'tone',
        dot: true,
        label: labeled ? (scale.degrees[idx] ?? '') : undefined,
        sub: isRoot && labeled ? noteName(midi) : undefined,
      };
    }
    return { marks: m, degreeRows: rows };
  }, [rootPc, scale]);

  useEffect(() => {
    api.setMarks(marks);
    return () => api.setMarks({});
  }, [api, marks]);

  useEffect(() => {
    api.setKeyHandler((midi) => {
      setLast({ midi, semis: ((midi - rootPc) % 12 + 12) % 12 });
    });
    return () => api.setKeyHandler(null);
  }, [api, rootPc]);

  const pick = (pc: number) => {
    setRootPc(pc);
    setLast(null);
  };

  return (
    <Panel>
      <Side kicker="01 · SCALES" title="音阶">
        <Note>{api.content['scales.intro']}</Note>
        <Field label="主音" hint="根音落在哪个音级">
          <div className="pc-grid">
            {ROOTS.map((pc) => (
              <Chip key={pc} on={pc === rootPc} onClick={() => pick(pc)}>
                {pitchClassName(pc)}
              </Chip>
            ))}
          </div>
        </Field>
        <Field label="音阶" hint="14 种常用音阶">
          <div className="scale-list">
            {SCALES.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`scale-row${s.id === scale.id ? ' on' : ''}`}
                onClick={() => {
                  setScaleId(s.id);
                  setLast(null);
                }}
              >
                <span className="scale-name">{s.name}</span>
                <span className="scale-en">{s.en}</span>
              </button>
            ))}
          </div>
        </Field>
        <div className="row">
          <button type="button" className="btn ghost" onClick={() => (playing ? stop() : demo())}>
            {playing ? '停止演示' : '上行 / 下行演示'}
          </button>
        </div>
        <Note>{api.content['scales.tip']}</Note>
      </Side>

      <Stage>
        <div className="hero-row">
          <div className="hero">
            <div className="hero-k">当前音阶</div>
            <div className="hero-v">
              {pitchClassName(rootPc)} {scale.name}
              <span className="hero-en">{scale.en}</span>
            </div>
            <div className="hero-formula">
              结构 {scaleStepFormula(scale)} <em>· 2 全音 / 1 半音</em>
            </div>
          </div>
          <div className="stat-row">
            <Stat k="音数" v={scale.intervals.length} />
            <Stat k="主音频率" v={`${(440 * Math.pow(2, (midiAt(rootPc, 4) - 69) / 12)).toFixed(1)} Hz`} sub={`${pitchClassName(rootPc)}4`} />
            <Stat
              k="钢琴上最近一次"
              v={last ? `${noteName(last.midi)}` : '—'}
              sub={last ? `${degreeOfSemis(last.semis, scale) || '非本阶音'} 级 · ${last.semis} 半音` : '点一个键试试'}
            />
          </div>
        </div>

        <div className="degree-table">
          <div className="dt-head">
            <span>级数</span>
            <span>音名</span>
            <span>半音</span>
            <span>在钢琴上</span>
            <span>听</span>
          </div>
          {degreeRows.map((r) => (
            <div className={`dt-row${r.semis === 0 ? ' root' : ''}`} key={r.pc + '-' + r.semis}>
              <span className="dt-deg">{r.degree}</span>
              <span>{r.note}</span>
              <span className="mono">{r.semis}</span>
              <span className="mono dim">{noteName(r.midi)}</span>
              <button
                type="button"
                className="mini"
                onClick={() => {
                  api.playNote(r.midi, { ms: 420 });
                  setLast({ midi: r.midi, semis: r.semis });
                }}
              >
                ▶
              </button>
            </div>
          ))}
        </div>
        <p className="stage-desc">{scale.desc}</p>
        <div className="legend">
          <span><i className="lg lg-root" />主音</span>
          <span><i className="lg lg-tone" />音阶音</span>
          <span className="dim">{api.content['scales.tip']}</span>
        </div>
      </Stage>
    </Panel>
  );
}
