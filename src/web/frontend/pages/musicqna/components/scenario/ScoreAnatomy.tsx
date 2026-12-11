// 谱面解剖：拿真谱（《唯一》前奏 1–3 小节）当标准案例，一个符号一个符号地点开看。
//
// 谱面不是示意图：坐标来自对原谱的符号检测，音高由「谱位 + 谱号 + 调号」算出来，
// 所以每个记号都落在它真正的位置上。点左下的符号卡 = 在谱上点亮它，并读「在哪 / 什么意思 / 怎么弹」。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { StageApi } from '../../types';
import {
  ACCENTS,
  LH,
  PAGE,
  RH,
  SYMBOLS,
  TIES,
  soundOf,
  yOf,
  type SymId,
  type SymMeta,
} from './score-anatomy.data';

const GAP = PAGE.lineGap;
const STEM = 27;

type Beam = { x1: number; y1: number; x2: number; y2: number; notes: { x: number; y: number }[] };

/** 每拍四个十六分：一根杠从上到下斜着把它们连起来，符干长度固定。 */
function beamsOf(bar: [number, number][]): Beam[] {
  const out: Beam[] = [];
  for (let g = 0; g < 4; g++) {
    const notes = bar.slice(g * 4, g * 4 + 4).map(([x, sp]) => ({ x, y: yOf(sp, 'treble') }));
    const first = notes[0]!;
    const last = notes[3]!;
    out.push({ x1: first.x + 3.2, y1: first.y - STEM, x2: last.x + 3.2, y2: last.y - STEM, notes });
  }
  return out;
}

/** 加线：谱位超出五线时，隔一格补一条短横线。 */
function ledgers(sp: number, clef: 'treble' | 'bass'): number[] {
  const out: number[] = [];
  if (sp <= -6) for (let s = -6; s >= sp; s -= 2) out.push(yOf(s, clef));
  if (sp >= 6) for (let s = 6; s <= sp; s += 2) out.push(yOf(s, clef));
  return out;
}

export default function ScoreAnatomy({ api, locked = false }: { api: StageApi; locked?: boolean }) {
  const [active, setActive] = useState<SymId | null>(null);
  const [pulse, setPulse] = useState<string | null>(null);
  const [lhPulse, setLhPulse] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [demo, setDemo] = useState<string | null>(null);
  const timers = useRef<number[]>([]);
  const apiRef = useRef(api);
  apiRef.current = api;
  const setMarks = api.setMarks;

  useEffect(() => {
    setMarks({});
  }, [setMarks]);

  const clearTimers = useCallback(() => {
    for (const t of timers.current) window.clearTimeout(t);
    timers.current = [];
  }, []);
  useEffect(() => clearTimers, [clearTimers]);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const stopAll = () => {
    clearTimers();
    setPlaying(false);
    setDemo(null);
    setPulse(null);
    setLhPulse(null);
  };

  const spot = active;
  const tone = (id: SymId) => (spot === null ? '' : spot === id ? ' on' : ' dim');
  const beams = useMemo(() => RH.map((bar) => beamsOf(bar)), []);

  /** 整段前奏：16 个十六分一小节，左手全音符在小节头。速度和谱头一致（♩=72）。 */
  const playAll = () => {
    if (playing) return stopAll();
    clearTimers();
    setDemo(null);
    setPlaying(true);
    const step = 60000 / 72 / 4;
    RH.forEach((bar, b) => {
      const barStart = b * 16 * step;
      LH[b]!.forEach(([, sp]) => {
        const s = soundOf(sp, 'bass');
        later(() => {
          apiRef.current.playNote(s.midi, { ms: 1500, velocity: 0.5 });
          setLhPulse(b);
        }, barStart);
      });
      bar.forEach(([x, sp], i) => {
        const s = soundOf(sp, 'treble');
        const hit = ACCENTS.some((a) => Math.abs(a - x) < 6);
        later(() => {
          apiRef.current.playNote(s.midi, { ms: 210, velocity: hit ? 0.95 : 0.42 });
          setPulse(`${b}-${i}`);
        }, barStart + i * step);
      });
    });
    later(() => {
      setPlaying(false);
      setPulse(null);
      setLhPulse(null);
    }, 48 * step + 700);
  };

  /** 三个小对比：重音在不在、力度差多少、延音线算不算一次发声。 */
  const playDemo = (kind: 'accent' | 'dyn' | 'tie') => {
    if (demo === kind) return stopAll();
    clearTimers();
    setPlaying(false);
    setDemo(kind);
    const seq: { midi: number; at: number; ms: number; v: number }[] = [];
    if (kind === 'accent' || kind === 'dyn') {
      const notes = kind === 'dyn' ? RH[0]!.slice(0, 4) : RH[0]!.slice(4, 8);
      notes.forEach(([, sp], i) => {
        const s = soundOf(sp, 'treble');
        const first = kind === 'dyn' ? 0.28 : i === 0 ? 0.95 : 0.42;
        seq.push({ midi: s.midi, at: i * 170, ms: 190, v: first });
        seq.push({ midi: s.midi, at: 950 + i * 170, ms: 190, v: kind === 'dyn' ? 0.95 : 0.42 });
      });
    } else {
      const s = soundOf(-5, 'treble');
      seq.push({ midi: s.midi, at: 0, ms: 560, v: 0.7 });
      seq.push({ midi: s.midi, at: 800, ms: 260, v: 0.7 });
      seq.push({ midi: s.midi, at: 1080, ms: 260, v: 0.7 });
    }
    for (const s of seq) later(() => apiRef.current.playNote(s.midi, { ms: s.ms, velocity: s.v }), s.at);
    later(() => setDemo(null), (kind === 'tie' ? 1500 : 1700));
  };

  const meta = SYMBOLS.find((s) => s.id === spot) ?? null;

  return (
    <div className={`sa-wrap${locked ? ' locked' : ''}`}>
      <div className="sa-bar">
        <p className="sa-cap">
          <b>《唯一》前奏 · 第 1–3 小节</b>
          <span>G.E.M. 邓紫棋 · 原谱 D♭ 大调 · 4/4 · ♩=72</span>
        </p>
        <button type="button" className={`q-btn${playing ? '' : ' primary'}`} disabled={locked} onClick={playAll}>
          {playing ? '■ 停下' : '▶ 听这三小节'}
        </button>
      </div>

      <div className="sa-scroll">
        <svg className="sa-svg" viewBox={PAGE.viewBox} role="img" aria-label="《唯一》前奏谱面，11 类符号已编号">
          {/* 五线 + 小节线 + 连谱号 */}
          <g className={`sa-sym sa-staff${tone('grand')}`}>
            <path
              className="sa-brace"
              d={`M ${PAGE.brace.x - 4} ${PAGE.brace.top} C ${PAGE.brace.x - 13} ${PAGE.brace.top + 10}, ${
                PAGE.brace.x - 13
              } 298, ${PAGE.brace.x - 7} 310.5 C ${PAGE.brace.x - 13} 323, ${PAGE.brace.x - 13} ${PAGE.brace.bottom - 10}, ${
                PAGE.brace.x - 4
              } ${PAGE.brace.bottom}`}
            />
            {[0, 1, 2, 3, 4].map((i) => (
              <g key={`l${i}`}>
                <line x1={110} x2={1068} y1={PAGE.trebleTop + i * GAP} y2={PAGE.trebleTop + i * GAP} />
                <line x1={110} x2={1068} y1={PAGE.bassTop + i * 8.5} y2={PAGE.bassTop + i * 8.5} />
              </g>
            ))}
            {PAGE.braces.map((x, i) => (
              <line key={x} className={i === 0 ? 'sa-barline thick' : 'sa-barline'} x1={x} x2={x} y1={246} y2={375} />
            ))}
          </g>

          {/* 谱号 */}
          <g className={`sa-sym${tone('clef')}`} fill="currentColor">
            <text className="sa-treble" x={PAGE.clefX} y={272}>
              𝄞
            </text>
            <text className="sa-bassclef-text" x={117} y={374}>
              𝄢
            </text>
          </g>

          {/* 调号：5 个降号，按 B E A D G 的固定位置 */}
          <g className={`sa-sym${tone('key')}`} fill="currentColor">
            {[270, 265.4, 274.4, 261.2, 278.7].map((fy, i) => (
              <text key={`t${i}`} className="sa-flat" x={PAGE.keyX + i * PAGE.keyStep} y={fy}>
                ♭
              </text>
            ))}
            {[373, 360.2, 347.5, 364.5, 351.7].map((fy, i) => (
              <text key={`b${i}`} className="sa-flat" x={PAGE.keyX + i * PAGE.keyStep} y={fy}>
                ♭
              </text>
            ))}
          </g>

          {/* 拍号 */}
          <g className={`sa-sym${tone('time')}`} fill="currentColor">
            {[0, 1].map((s) => (
              <g key={s}>
                <text className="sa-time" x={PAGE.timeX} y={(s ? PAGE.bassTop : PAGE.trebleTop) + 15}>
                  4
                </text>
                <text className="sa-time" x={PAGE.timeX} y={(s ? PAGE.bassTop : PAGE.trebleTop) + 32}>
                  4
                </text>
              </g>
            ))}
          </g>

          {/* 速度 */}
          <g className={`sa-sym${tone('tempo')}`} fill="currentColor">
            <text className="sa-tempo" x={PAGE.tempo.x} y={PAGE.tempo.y}>
              ♩ = 72
            </text>
          </g>

          {/* 力度 p */}
          <g className={`sa-sym${tone('dyn')}`} fill="currentColor">
            <text className="sa-dyn" x={PAGE.dyn.x} y={PAGE.dyn.y}>
              p
            </text>
          </g>

          {/* 右手十六分：符头 / 符干 / 符杠 / 加线 */}
          {RH.map((bar, b) =>
            bar.map(([x, sp], i) => {
              const y = yOf(sp, 'treble');
              const key = `${b}-${i}`;
              return (
                <g key={key} className={`sa-note${pulse === key ? ' lit' : ''}`}>
                  {ledgers(sp, 'treble').map((ly) => (
                    <line key={ly} className="sa-ledger" x1={x - 8} x2={x + 8} y1={ly} y2={ly} />
                  ))}
                  <ellipse className="sa-head" cx={x} cy={y} rx={4.4} ry={3.3} transform={`rotate(-18 ${x} ${y})`} />
                </g>
              );
            }),
          )}

          {/* 符杠组：两根横杠 + 符干 */}
          {beams.map((bar, b) =>
            bar.map((bm, g) => (
              <g key={`${b}-${g}`} className={`sa-sym sa-beam${tone('beam')}`}>
                <line x1={bm.x1} y1={bm.y1} x2={bm.x2} y2={bm.y1 + Math.max(-3.5, Math.min(3.5, bm.y2 - bm.y1))} strokeWidth={3.2} />
                <line x1={bm.x1} y1={bm.y1 + 4} x2={bm.x2} y2={bm.y1 + 4 + Math.max(-3.5, Math.min(3.5, bm.y2 - bm.y1))} strokeWidth={1.5} />
                {bm.notes.map((n, i) => {
                  const by = bm.y1 + (Math.max(-3.5, Math.min(3.5, bm.y2 - bm.y1)) * i) / 3;
                  return <line key={i} x1={n.x + 3.2} y1={n.y - 1} x2={n.x + 3.2} y2={by} strokeWidth={1.5} />;
                })}
              </g>
            )),
          )}

          {/* 重音 > */}
          <g className={`sa-sym${tone('accent')}`}>
            {ACCENTS.map((x) => {
              const note = RH.flat().find(([nx]) => Math.abs(nx - x) < 7);
              const y = (note ? yOf(note[1], 'treble') : 280) - 44;
              return <path key={x} className="sa-accent" d={`M ${x - 6} ${y} L ${x} ${y + 5.5} L ${x + 6} ${y}`} />;
            })}
          </g>

          {/* 延音线 */}
          <g className={`sa-sym${tone('tie')}`}>
            {TIES.map((t) => (
              <path
                key={t.from}
                className="sa-tie"
                d={`M ${t.from + 4} ${yOf(-5, 'treble') + 5} C ${t.from + 8} ${yOf(-5, 'treble') + 11}, ${
                  t.to - 8
                } ${yOf(-5, 'treble') + 11}, ${t.to - 3} ${yOf(-5, 'treble') + 5}`}
              />
            ))}
          </g>

          {/* 左手全音符 */}
          <g className={`sa-sym${tone('whole')}`}>
            {LH.map((bar, b) =>
              bar.map(([x, sp], i) => {
                const y = yOf(sp, 'bass');
                return (
                  <g key={`${b}-${i}`} className={`sa-note${lhPulse === b ? ' lit' : ''}`}>
                    {ledgers(sp, 'bass').map((ly) => (
                      <line key={ly} className="sa-ledger" x1={x - 8} x2={x + 8} y1={ly} y2={ly} />
                    ))}
                    <ellipse
                      className="sa-whole"
                      cx={x}
                      cy={y}
                      rx={5}
                      ry={3.5}
                      transform={`rotate(-18 ${x} ${y})`}
                    />
                  </g>
                );
              }),
            )}
          </g>

          {/* 踏板 */}
          <g className={`sa-sym${tone('pedal')}`} fill="currentColor">
            {PAGE.pedal.map((p) => (
              <g key={p.x}>
                <text className="sa-pedal" x={p.x} y={PAGE.pedalY + 4}>
                  Ped.
                </text>
                <line className="sa-pedline" x1={p.x + 26} x2={p.end} y1={PAGE.pedalY} y2={PAGE.pedalY} />
                <line className="sa-pedline" x1={p.end} x2={p.end} y1={PAGE.pedalY} y2={PAGE.pedalY - 7} />
              </g>
            ))}
          </g>

          {/* 批注号码：默认全在，点中放大；引线指向符号本身 */}
          <g className="sa-badges">
            {SYMBOLS.map((s) => (
              <g
                key={s.id}
                className={`sa-badge${spot === s.id ? ' on' : ''}${spot && spot !== s.id ? ' dim' : ''}`}
                onClick={() => setActive(spot === s.id ? null : s.id)}
                role="button"
                tabIndex={0}
                aria-label={`第 ${s.no} 号符号：${s.name}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setActive(s.id);
                }}
              >
                <line x1={s.badge[0]} y1={s.badge[1]} x2={s.anchor[0]} y2={s.anchor[1]} />
                <circle cx={s.badge[0]} cy={s.badge[1]} r={8.6} />
                <text x={s.badge[0]} y={s.badge[1] + 3}>
                  {s.no}
                </text>
              </g>
            ))}
          </g>
        </svg>
      </div>

      <div className={`sa-detail${meta ? ' on' : ''}`}>
        {meta ? (
          <SymDetail meta={meta} demo={demo} locked={locked} onDemo={playDemo} />
        ) : (
          <p className="sa-empty">点谱上的号码，或点下面任意一张符号卡：谱上会只亮出这一类，下面读出它在哪、什么意思、怎么弹。</p>
        )}
      </div>

      <div className="sa-grid">
        {SYMBOLS.map((s) => (
          <button
            type="button"
            key={s.id}
            className={`sa-card${spot === s.id ? ' on' : ''}`}
            onClick={() => setActive(spot === s.id ? null : s.id)}
          >
            <i>{s.no}</i>
            <b>{s.name}</b>
            <span>{s.short}</span>
          </button>
        ))}
      </div>

      <p className="sa-foot">
        这张谱已经落进曲目库：
        <Link className="sa-go" to="/music-practice/unique-gem">
          打开《唯一》练习谱，跟手弹一遍 →
        </Link>
      </p>
    </div>
  );
}

function SymDetail({
  meta,
  demo,
  locked,
  onDemo,
}: {
  meta: SymMeta;
  demo: string | null;
  locked: boolean;
  onDemo: (kind: 'accent' | 'dyn' | 'tie') => void;
}) {
  const label = meta.demo === 'accent' ? '听：有重音 / 没重音' : meta.demo === 'dyn' ? '听：p 和 f 的差别' : '听：延音线 vs 重弹';
  return (
    <div className="sa-detail-in">
      <div className="sa-detail-head">
        <i>{meta.no}</i>
        <b>{meta.name}</b>
        {meta.demo ? (
          <button type="button" className="q-btn" disabled={locked} onClick={() => onDemo(meta.demo!)}>
            {demo === meta.demo ? '■ 停' : label}
          </button>
        ) : null}
      </div>
      <dl>
        <dt>在哪</dt>
        <dd>{meta.where}</dd>
        <dt>什么意思</dt>
        <dd>{meta.means}</dd>
        <dt>怎么弹</dt>
        <dd>{meta.effect}</dd>
      </dl>
    </div>
  );
}
