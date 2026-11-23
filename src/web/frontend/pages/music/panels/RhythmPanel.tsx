// 节奏模块：下半段钢琴变成 16 格（4/4）节奏板。开节拍器后踩键即录音，循环回放。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chip, ChipRow, Field, Note, Panel, Side, Stage, Stat, type PanelApi } from '../ui';
import type { MarkMap } from '../components/Piano';
import { RHYTHM_PATTERNS, isBlackPc, noteName, pcOf } from '../theory';

const START_MIDI = 48; // C3

function stepKeys(count: number): number[] {
  const out: number[] = [];
  for (let m = START_MIDI; m <= 108 && out.length < count; m++) {
    if (!isBlackPc(pcOf(m))) out.push(m);
  }
  return out;
}

export default function RhythmPanel({ api }: { api: PanelApi }) {
  const [bpm, setBpm] = useState(88);
  const [beats, setBeats] = useState(4);
  const [patternId, setPatternId] = useState('quarter');
  const [hits, setHits] = useState<Record<number, number>>({});
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(0);
  const timer = useRef<number | null>(null);
  const stepRef = useRef(0);
  const hitsRef = useRef(hits);
  const bpmRef = useRef(bpm);
  const runningRef = useRef(running);
  const startRef = useRef<() => void>(() => {});

  const steps = beats * 4;
  const keys = useMemo(() => stepKeys(steps), [steps]);
  const pattern = RHYTHM_PATTERNS.find((p) => p.id === patternId) ?? RHYTHM_PATTERNS[0]!;

  hitsRef.current = hits;
  bpmRef.current = bpm;
  runningRef.current = running;

  const stop = useCallback(() => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    setRunning(false);
    stepRef.current = 0;
    setStep(0);
  }, []);

  useEffect(() => () => stop(), [stop]);

  const start = useCallback(() => {
    if (timer.current !== null) window.clearInterval(timer.current);
    stepRef.current = -1;
    setStep(0);
    setRunning(true);
    timer.current = window.setInterval(() => {
      const s = (stepRef.current + 1) % (beats * 4);
      stepRef.current = s;
      setStep(s);
      if (s % 4 === 0) api.tick(s === 0);
      const hit = hitsRef.current[s];
      if (hit !== undefined) api.playNote(hit, { ms: Math.min(420, 60000 / bpmRef.current / 3), velocity: 0.9 });
    }, 60000 / bpmRef.current / 4);
  }, [api, beats]);

  startRef.current = start;

  useEffect(() => {
    if (!runningRef.current) return;
    // 改 BPM / 拍号时按新参数重排定时器；只依赖参数本身，避免每次按键都重开
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    startRef.current();
  }, [bpm, beats]);

  const marks = useMemo(() => {
    const m: MarkMap = {};
    keys.forEach((midi, i) => {
      const beatStart = i % 4 === 0;
      const hit = hits[i];
      m[midi] = {
        tone: hit !== undefined ? (beatStart ? 'root' : 'tone') : beatStart ? 'accent' : 'guide',
        dot: true,
        label: beatStart ? String(i / 4 + 1) : hit !== undefined ? '·' : undefined,
        sub: hit !== undefined ? noteName(hit) : undefined,
      };
    });
    return m;
  }, [hits, keys]);

  useEffect(() => {
    api.setMarks(marks);
    return () => api.setMarks({});
  }, [api, marks]);

  useEffect(() => {
    api.setKeyHandler((midi) => {
      if (!running) return;
      const idx = keys.indexOf(midi);
      if (idx < 0) return;
      setHits((cur) => ({ ...cur, [stepRef.current]: midi }));
    });
    return () => api.setKeyHandler(null);
  }, [api, keys, running]);

  const applyPattern = (id: string) => {
    setPatternId(id);
    const p = RHYTHM_PATTERNS.find((x) => x.id === id) ?? RHYTHM_PATTERNS[0]!;
    const next: Record<number, number> = {};
    for (let b = 0; b < beats; b++) {
      for (let s = 0; s < 4; s++) {
        if (p.perBeat[s]) {
          const idx = b * 4 + s;
          next[idx] = keys[idx] ?? START_MIDI + idx;
        }
      }
    }
    setHits(next);
  };

  const activeHits = Object.keys(hits).length;

  return (
    <Panel>
      <Side kicker="04 · RHYTHM" title="节奏">
        <Note>{api.content['rhythm.intro']}</Note>
        <Field label="速度" hint={`${bpm} BPM · 每格 ${(60000 / bpm / 4).toFixed(0)} ms`}>
          <input type="range" min={50} max={180} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} />
        </Field>
        <Field label="拍号">
          <ChipRow>
            {[
              { b: 4, label: '4 / 4' },
              { b: 3, label: '3 / 4' },
              { b: 6, label: '6 / 8' },
            ].map((x) => (
              <Chip key={x.b} on={beats === x.b} onClick={() => { setBeats(x.b); stop(); setHits({}); }}>
                {x.label}
              </Chip>
            ))}
          </ChipRow>
        </Field>
        <Field label="节奏型" hint="选中即铺满整小节">
          <div className="chips wrap">
            {RHYTHM_PATTERNS.map((p) => (
              <Chip key={p.id} on={p.id === patternId} onClick={() => applyPattern(p.id)}>
                {p.name}
              </Chip>
            ))}
          </div>
        </Field>
        <div className="row wrap">
          <button type="button" className="btn" onClick={() => (running ? stop() : start())}>
            {running ? '停止' : '开节拍器'}
          </button>
          <button type="button" className="btn ghost" onClick={() => { setHits({}); applyPattern('empty'); }}>清空网格</button>
        </div>
        <div className="stat-row">
          <Stat k="已录" v={`${activeHits} 格`} />
          <Stat k="当前格" v={running ? `${step + 1} / ${steps}` : '—'} />
        </div>
        <Note>{api.content['rhythm.tip']}</Note>
      </Side>

      <Stage>
        <div className="rhythm-head">
          <div className="hero">
            <div className="hero-k">网格</div>
            <div className="hero-v big">{pattern.name}</div>
            <div className="hero-formula">{beats} 拍 × 4 个十六分 = {steps} 格 · 每拍第一格是强位</div>
          </div>
          <div className="stat-row">
            <Stat k="模式" v={running ? '运行中' : '待机'} />
            <Stat k="拍点声" v={running ? '哒 · 哒' : '—'} />
          </div>
        </div>

        <div className="grid" style={{ gridTemplateColumns: `repeat(${steps}, minmax(0, 1fr))` }}>
          {Array.from({ length: steps }, (_, i) => {
            const beatStart = i % 4 === 0;
            return (
              <button
                key={i}
                type="button"
                className={`cell${beatStart ? ' beat' : ''}${hits[i] !== undefined ? ' hit' : ''}${running && i === step ? ' on' : ''}`}
                onClick={() => {
                  setHits((cur) => {
                    const next = { ...cur };
                    if (next[i] !== undefined) delete next[i];
                    else next[i] = keys[i] ?? START_MIDI + i;
                    return next;
                  });
                }}
                title={`第 ${i + 1} 格${beatStart ? '（强位）' : ''} → ${noteName(keys[i] ?? 60)}`}
              >
                <span className="cell-i">{i + 1}</span>
                {hits[i] !== undefined ? <span className="cell-note">{noteName(hits[i])}</span> : null}
              </button>
            );
          })}
        </div>

        <div className="pads-note">
          琴键映射：从 C3 起的 {steps} 个白键依次是第 1–{steps} 格。开节拍器后点键 = 在「当前格」落一个音；
          循环播放时每个落点会用对应琴键的音高回放。
        </div>
        <div className="legend">
          <span><i className="lg lg-root" />强位落点</span>
          <span><i className="lg lg-tone" />弱位落点</span>
          <span><i className="lg lg-accent" />本拍强位</span>
        </div>
        <p className="stage-desc">
          节奏不是伴奏的附属品：同一组音，改变落点与强弱，就会从进行曲变成摇摆。先把「一拍四格」的坐标感练成肌肉记忆，再谈切分。
        </p>
      </Stage>
    </Panel>
  );
}
