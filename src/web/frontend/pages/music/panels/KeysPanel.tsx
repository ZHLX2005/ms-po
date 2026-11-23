// 调性模块：五度圈 + 调号 + 关系小调。选一个调，钢琴把音阶与主和弦一起点亮。
import { useEffect, useMemo, useState } from 'react';
import { Note, Panel, Side, Stage, Stat, type PanelApi } from '../ui';
import type { MarkMap } from '../components/Piano';
import {
  CHORDS, DIATONIC_TRIADS, INTERVALS, KEYS, SCALES, chordTones, midiAt, noteName, pcOf, pitchClassName,
} from '../theory';

const MAJOR = SCALES.find((s) => s.id === 'major')!;
const MINOR = SCALES.find((s) => s.id === 'naturalMinor')!;
const CIRCLE = KEYS.map((k, i) => ({ ...k, angle: -90 + i * 30 }));

export default function KeysPanel({ api }: { api: PanelApi }) {
  const [pc, setPc] = useState(0);
  const key = KEYS.find((k) => k.pc === pc) ?? KEYS[0]!;
  const [showMinor, setShowMinor] = useState(false);

  const scale = showMinor ? MINOR : MAJOR;
  const rootPc = showMinor ? key.relativeMinorPc : key.pc;

  const marks = useMemo(() => {
    const m: MarkMap = {};
    const tones = chordTones(midiAt(rootPc, 3), CHORDS[0]!, 0);
    for (let midi = 21; midi <= 108; midi++) {
      const rel = ((pcOf(midi) - rootPc) % 12 + 12) % 12;
      const idx = scale.intervals.indexOf(rel);
      if (idx < 0) continue;
      const isTonic = idx === 0;
      m[midi] = {
        tone: isTonic ? 'root' : 'tone',
        dot: true,
        label: midi >= 36 && midi <= 84 ? scale.degrees[idx] : undefined,
      };
    }
    tones.forEach((midi, i) => {
      m[midi] = { tone: i === 0 ? 'root' : 'accent', dot: true, label: ['R', '3', '5'][i], sub: noteName(midi) };
    });
    return m;
  }, [rootPc, scale, pcOf]);

  useEffect(() => {
    api.setMarks(marks);
    return () => api.setMarks({});
  }, [api, marks]);

  const playTonic = () => {
    chordTones(midiAt(rootPc, 3), CHORDS[0]!, 0).forEach((midi, i) => {
      window.setTimeout(() => api.playNote(midi, { ms: 900, velocity: 0.85 }), i * 50);
    });
  };

  return (
    <Panel>
      <Side kicker="05 · KEYS" title="调性 · 五度圈">
        <Note>{api.content['keys.intro']}</Note>
        <div className="row">
          <button type="button" className={`btn${showMinor ? '' : ' on'}`} onClick={() => setShowMinor(false)}>大调</button>
          <button type="button" className={`btn ghost${showMinor ? ' on' : ''}`} onClick={() => setShowMinor(true)}>关系小调</button>
        </div>
        <div className="key-facts">
          <div><span>调号</span><b>{key.accidentals}</b></div>
          <div><span>关系小调</span><b>{key.minor}</b></div>
          <div><span>主音</span><b>{pitchClassName(rootPc)}</b></div>
          <div><span>音阶</span><b>{showMinor ? '自然小调' : '自然大调'}</b></div>
        </div>
        <button type="button" className="btn" onClick={playTonic}>听主和弦 I</button>
        <Note>{api.content['keys.circle']}</Note>
        <div className="key-cli">
          CLI：<code>ms-po content set --key keys.intro --text "…"</code>
        </div>
      </Side>

      <Stage>
        <div className="keys-wrap">
          <div className="circle">
            <div className="circle-center">
              <span className="kicker">KEY</span>
              <b>{pitchClassName(rootPc)}</b>
              <em>{showMinor ? 'minor' : 'major'}</em>
            </div>
            {CIRCLE.map((k) => {
              const on = k.pc === pc;
              const pos = {
                left: `${50 + 43 * Math.cos((k.angle * Math.PI) / 180)}%`,
                top: `${50 + 43 * Math.sin((k.angle * Math.PI) / 180)}%`,
              };
              return (
                <button
                  key={k.pc}
                  type="button"
                  className={`circle-node${on ? ' on' : ''}`}
                  style={pos}
                  onClick={() => setPc(k.pc)}
                  title={`${k.major} 大调 · ${k.accidentals}`}
                >
                  <b>{k.major}</b>
                  <span>{k.minor}</span>
                </button>
              );
            })}
          </div>

          <div className="keys-side">
            <div className="stat-row">
              <Stat k="调号数" v={key.count} sub={key.type === 'sharp' ? '升号' : key.type === 'flat' ? '降号' : '无'} />
              <Stat k="主音频率" v={`${(440 * Math.pow(2, (midiAt(rootPc, 4) - 69) / 12)).toFixed(1)} Hz`} />
            </div>
            <div className="dt-head">
              <span>级数</span><span>和弦</span><span>性质</span><span>听</span>
            </div>
            <div className="key-chords">
              {DIATONIC_TRIADS.map((d) => {
                const chordRoot = (rootPc + scale.intervals[d.degree]!) % 12;
                const def = CHORDS.find((c) => c.id === d.chordId)!;
                return (
                  <div className="kc-row" key={d.roman}>
                    <span className="dt-deg">{d.roman}</span>
                    <span className="mono">{pitchClassName(chordRoot)}{def.suffix}</span>
                    <span className="dim">{d.nameZh}</span>
                    <button
                      type="button"
                      className="mini"
                      onClick={() => {
                        chordTones(midiAt(chordRoot, 3), def, 0).forEach((midi, i) => {
                          window.setTimeout(() => api.playNote(midi, { ms: 800 }), i * 45);
                        });
                      }}
                    >
                      ▶
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="key-rel">
              {KEYS.filter((k) => k.pc !== key.pc)
                .slice(0, 6)
                .map((k) => (
                  <button key={k.pc} type="button" className="mini-wide" onClick={() => setPc(k.pc)}>
                    {k.major}
                  </button>
                ))}
            </div>
          </div>
        </div>
        <p className="stage-desc">
          五度圈不是背出来的，是「数」出来的：从 C 起每走一格升一个纯五度，调号就多一个♯；反方向多一个♭。
          相邻的调共享绝大部分音，所以转调才顺耳。{` 常用音程：${INTERVALS.length} 种，全部可以在音程模块里听。`}
        </p>
        <div className="legend">
          <span><i className="lg lg-root" />主音</span>
          <span><i className="lg lg-tone" />调内音</span>
          <span><i className="lg lg-accent" />主三和弦</span>
        </div>
      </Stage>
    </Panel>
  );
}
