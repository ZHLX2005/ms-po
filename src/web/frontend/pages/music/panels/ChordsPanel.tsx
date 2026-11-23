// 和弦模块：结构（根音/三音/五音/七音）+ 级数进行。钢琴投影当前和弦的所有音。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chip, ChipRow, Field, Note, Panel, Side, Stage, Stat, type PanelApi } from '../ui';
import type { MarkMap } from '../components/Piano';
import {
  CHORDS, DIATONIC_TRIADS, PROGRESSIONS, chordTones, midiAt, noteName, pcOf, pitchClassName, SCALES,
} from '../theory';

const ROOTS = Array.from({ length: 12 }, (_, i) => i);
const MAJOR = SCALES.find((s) => s.id === 'major')!;

function rot<T>(arr: T[], n: number): T[] {
  const k = ((n % arr.length) + arr.length) % arr.length;
  return [...arr.slice(k), ...arr.slice(0, k)];
}

export default function ChordsPanel({ api }: { api: PanelApi }) {
  const [rootPc, setRootPc] = useState(0);
  const [chordId, setChordId] = useState('maj');
  const [inversion, setInversion] = useState(0);
  const [progId, setProgId] = useState('pop');
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timers = useRef<number[]>([]);
  const chord = CHORDS.find((c) => c.id === chordId) ?? CHORDS[0]!;
  const prog = PROGRESSIONS.find((p) => p.id === progId) ?? PROGRESSIONS[0]!;

  const clearTimers = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }, []);
  useEffect(() => () => clearTimers(), [clearTimers]);

  const voicing = useMemo(() => {
    const base = midiAt(rootPc, 3);
    const notes = chordTones(base, chord, inversion);
    const roles = rot(chord.roles, inversion);
    return notes.map((midi, i) => ({ midi, role: roles[i] ?? '?', pc: pcOf(midi) }));
  }, [rootPc, chord, inversion]);

  const progChords = useMemo(
    () =>
      prog.degrees.map((deg) => {
        const root = (rootPc + MAJOR.intervals[deg]!) % 12;
        const quality = DIATONIC_TRIADS[deg]!;
        const def = CHORDS.find((c) => c.id === quality.chordId) ?? CHORDS[0]!;
        return {
          root,
          def,
          roman: quality.roman,
          nameZh: quality.nameZh,
          symbol: `${pitchClassName(root)}${def.suffix}`,
          midi: midiAt(root, 3),
        };
      }),
    [prog.degrees, rootPc],
  );

  const marks = useMemo(() => {
    const m: MarkMap = {};
    voicing.forEach((v) => {
      m[v.midi] = { tone: v.role === 'R' ? 'root' : 'tone', dot: true, label: v.role, sub: noteName(v.midi) };
    });
    for (let midi = 21; midi <= 108; midi++) {
      if (m[midi]) continue;
      const pc = pcOf(midi);
      const idx = chord.intervals.indexOf(((pc - rootPc) % 12 + 12) % 12);
      if (idx >= 0) m[midi] = { tone: 'guide', dot: true, label: midi >= 48 && midi <= 72 ? chord.roles[idx] : undefined };
    }
    // 进行里非当前和弦的根音给一点弱提示
    progChords.forEach((c, i) => {
      if (i !== step) return;
      const mm = midiAt(c.root, 4);
      m[mm] = { tone: 'accent', dot: true, label: c.roman };
    });
    void 0;
    return m;
  }, [chord, rootPc, voicing, progChords, step]);

  useEffect(() => {
    api.setMarks(marks);
    return () => api.setMarks({});
  }, [api, marks]);

  const playVoicing = useCallback(
    (root: number, def: (typeof CHORDS)[number], inv = 0, delay = 0) => {
      const notes = chordTones(midiAt(root, 3), def, inv);
      notes.forEach((midi, i) => {
        timers.current.push(
          window.setTimeout(() => api.playNote(midi, { ms: 800, velocity: 0.85 }), delay + i * 45),
        );
      });
    },
    [api],
  );

  const playProg = useCallback(() => {
    clearTimers();
    setPlaying(true);
    progChords.forEach((c, i) => {
      timers.current.push(
        window.setTimeout(() => {
          setStep(i);
          playVoicing(c.root, c.def, 0, 0);
          if (i === progChords.length - 1) setPlaying(false);
        }, i * 1700),
      );
    });
  }, [clearTimers, playVoicing, progChords]);

  const symbol = `${pitchClassName(rootPc)}${chord.suffix}`;

  return (
    <Panel>
      <Side kicker="02 · CHORDS" title="和弦">
        <Note>{api.content['chords.intro']}</Note>
        <Field label="根音">
          <div className="pc-grid">
            {ROOTS.map((pc) => (
              <Chip key={pc} on={pc === rootPc} onClick={() => { setRootPc(pc); setInversion(0); }}>
                {pitchClassName(pc)}
              </Chip>
            ))}
          </div>
        </Field>
        <Field label="和弦性质" hint="三和弦 / 七和弦 / 挂留">
          <div className="chord-list">
            {CHORDS.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`scale-row${c.id === chord.id ? ' on' : ''}`}
                onClick={() => { setChordId(c.id); setInversion(0); }}
              >
                <span className="scale-name">{c.name}</span>
                <span className="scale-en">{c.suffix || 'maj'}</span>
              </button>
            ))}
          </div>
        </Field>
        <Field label="转位" hint="把低音换到上方">
          <ChipRow>
            {chord.intervals.map((_, i) => (
              <Chip key={i} on={i === inversion} onClick={() => setInversion(i)}>
                {i === 0 ? '原位' : `第 ${i} 转位`}
              </Chip>
            ))}
          </ChipRow>
        </Field>
        <div className="row">
          <button type="button" className="btn" onClick={() => playVoicing(rootPc, chord, inversion)}>
            听这个和弦
          </button>
          <button type="button" className="btn ghost" onClick={() => { stopAll(); playProg(); }}>
            {playing ? '重播进行' : '播放进行'}
          </button>
        </div>
        <Note>{api.content['chords.progression']}</Note>
      </Side>

      <Stage>
        <div className="hero-row">
          <div className="hero">
            <div className="hero-k">当前和弦</div>
            <div className="hero-v big">{symbol}</div>
            <div className="hero-formula">{chord.name} · {chord.desc}</div>
          </div>
          <div className="stat-row">
            <Stat k="音数" v={chord.intervals.length} />
            <Stat k="低音" v={noteName(voicing[0]?.midi ?? 48)} />
            <Stat k="结构" v={chord.roles.join(' · ')} sub={voicing.map((v) => noteName(v.midi)).join(' — ')} />
          </div>
        </div>

        <div className="chord-tone-row">
          {voicing.map((v, i) => (
            <div className={`tone-card${v.role === 'R' ? ' root' : ''}`} key={i}>
              <div className="tone-role">{v.role}</div>
              <div className="tone-note">{noteName(v.midi)}</div>
              <button type="button" className="mini" onClick={() => api.playNote(v.midi, { ms: 600 })}>▶</button>
            </div>
          ))}
        </div>

        <div className="prog-block">
          <div className="prog-head">
            <span className="kicker">进行</span>
            <strong>{prog.name}</strong>
            <em>{prog.desc}</em>
          </div>
          <div className="prog-row">
            {progChords.map((c, i) => (
              <button
                key={i}
                type="button"
                className={`prog-card${i === step ? ' on' : ''}`}
                onClick={() => {
                  setStep(i);
                  playVoicing(c.root, c.def, 0, 0);
                }}
              >
                <span className="prog-roman">{c.roman}</span>
                <span className="prog-sym">{c.symbol}</span>
                <span className="prog-zh">{c.nameZh}</span>
              </button>
            ))}
          </div>
          <div className="prog-foot">
            {PROGRESSIONS.map((p) => (
              <Chip
                key={p.id}
                on={p.id === progId}
                onClick={() => { setProgId(p.id); setStep(0); stopAll(); }}
              >
                {p.name}
              </Chip>
            ))}
          </div>
        </div>

        <div className="chord-degree-list">
          {DIATONIC_TRIADS.map((d, i) => {
            const root = (rootPc + MAJOR.intervals[d.degree]!) % 12;
            const def = CHORDS.find((c) => c.id === d.chordId)!;
            return (
              <button
                key={i}
                type="button"
                className="diatonic"
                onClick={() => playVoicing(root, def, 0, 0)}
              >
                <b>{d.roman}</b>
                <span>{pitchClassName(root)}{def.suffix}</span>
              </button>
            );
          })}
        </div>
        <div className="legend">
          <span><i className="lg lg-root" />根音 R</span>
          <span><i className="lg lg-tone" />和弦音</span>
          <span><i className="lg lg-guide" />同音级的其它八度</span>
        </div>
      </Stage>
    </Panel>
  );

  function stopAll() {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setPlaying(false);
    api.setMarks(marks);
  }
}
