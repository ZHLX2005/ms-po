// 单曲目练习页（#/music-practice/<id>）：谱面 + 控制条 + 钢琴，全屏专注。
//
// 上一页是曲目库；这一页没有任何「换一首」的控件——换曲只有一条路：回曲目库再点开。
// 练习页默认不展示键位（真琴练习不看键位），键位与钢琴设置在内层页 /music-keys。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import InnerTop from '../../../components/inner-top';
import PianoDock from '../../../components/piano/PianoDock';
import { loadKeyboard } from '../../../components/piano/keyboard';
import { DEFAULT_TIMBRE, synth, type Timbre } from '../../../components/piano/synth';
import type { MarkMap } from '../../../components/piano';
import type { StageApi } from '../../../components/piano/types';
import type { PracticeScore } from '../../../../../modules/music-practice/schemas.js';
import { buildTimeline, eventIndexAt, measureIndexAt, phraseIndexAt, targetMidis, type PracticeTimeline } from '../model';
import { describeScore } from '../profile';
import { DEFAULT_PREFS, loadPrefs, savePrefs, type LoopMode, type PracticePrefs } from '../storage';
import PracticeStaff from './PracticeStaff';
import PracticeTransport from './PracticeTransport';
import PracticeRoll, { OverlaySlot } from './PracticeRoll';

function firstEventAt(tl: PracticeTimeline, beat: number): number {
  for (let i = 0; i < tl.events.length; i++) if (tl.events[i]!.beat >= beat - 1e-6) return i;
  return tl.events.length;
}

function loopRangeOf(tl: PracticeTimeline, prefs: PracticePrefs, beat: number): { a: number; b: number } | null {
  if (prefs.loop === 'ab' && prefs.loopB > prefs.loopA) return { a: prefs.loopA, b: prefs.loopB };
  if (prefs.loop === 'phrase') {
    const p = tl.phrases[phraseIndexAt(tl, beat)];
    if (p) return { a: p.start, b: p.end };
  }
  return null;
}

export default function PracticeStage({ id, scores, loading }: { id: string; scores: PracticeScore[]; loading: boolean }) {
  const { pathname } = useLocation();
  const score = useMemo(() => scores.find((s) => (s.id ?? s.title) === id), [scores, id]);
  const tl = useMemo(() => (score ? buildTimeline(score) : null), [score]);
  // 谱面档案：把时间轴算成「这一份谱子该有的标准信息」，换谱子自动跟着变
  const profile = useMemo(() => (tl ? describeScore(tl) : null), [tl]);
  const tlRef = useRef<PracticeTimeline | null>(tl);
  tlRef.current = tl;

  const [keyboard] = useState(() => loadKeyboard());
  const [marks, setMarks] = useState<MarkMap>({});
  const [pressed, setPressed] = useState<Set<number>>(new Set());
  const [timbre, setTimbre] = useState<Timbre>(DEFAULT_TIMBRE);
  const [volume, setVolume] = useState(0.55);
  const [lastNote, setLastNote] = useState<number | null>(null);
  const keyHandler = useRef<((midi: number) => void) | null>(null);

  const [prefs, setPrefs] = useState<PracticePrefs>(DEFAULT_PREFS);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const currentEvent = tl ? eventIndexAt(tl, pos) : -1;

  const posRef = useRef(0);
  const cursorRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const followRef = useRef<{ eventIndex: number; need: Set<number>; got: Set<number> } | null>(null);

  // 进这一首：载入它自己的进度与偏好
  useEffect(() => {
    const t = tlRef.current;
    if (!t) return;
    const p = loadPrefs(t.id, t.totalBeats);
    setPrefs(p);
    setPos(p.pos);
    posRef.current = p.pos;
    cursorRef.current = firstEventAt(t, p.pos);
    followRef.current = null;
    setPlaying(false);
    setHits(0);
    setMisses(0);
    document.title = `${t.title} · 跟手练习 · ms-po`;
  }, [tl?.id]);

  // 偏好变化 / 停止播放时落盘（播放中不写，避免每帧写 localStorage）
  useEffect(() => {
    const t = tlRef.current;
    if (!t) return;
    savePrefs(t.id, { ...prefs, pos: posRef.current });
  }, [prefs, playing, tl?.id]);

  const api: StageApi = useMemo(
    () => ({
      setMarks,
      setKeyHandler: (fn) => {
        keyHandler.current = fn;
      },
      playNote: (midi, opts) => {
        synth.play(midi, opts?.timbre ?? timbre, opts?.velocity ?? 0.9);
        setLastNote(midi);
        setPressed((cur) => new Set(cur).add(midi));
        window.setTimeout(() => {
          synth.stop(midi);
          setPressed((cur) => {
            const next = new Set(cur);
            next.delete(midi);
            return next;
          });
        }, opts?.ms ?? 520);
      },
      tick: (accent) => synth.tick(accent),
      pressed,
      lastNote,
    }),
    [timbre, pressed, lastNote],
  );
  const apiRef = useRef(api);
  apiRef.current = api;

  const seek = useCallback((beat: number) => {
    const t = tlRef.current;
    if (!t) return;
    const b = Math.min(Math.max(0, beat), t.totalBeats);
    posRef.current = b;
    setPos(b);
    cursorRef.current = firstEventAt(t, b);
    followRef.current = null;
  }, []);

  const seekEvent = useCallback(
    (index: number) => {
      const t = tlRef.current;
      const e = t?.events[index];
      if (e) seek(e.beat);
    },
    [seek],
  );

  const step = useCallback(
    (delta: number) => {
      const t = tlRef.current;
      if (!t || !t.events.length) return;
      const idx = eventIndexAt(t, posRef.current);
      const target = Math.min(t.events.length - 1, Math.max(0, idx + delta));
      seek(t.events[target]!.beat);
    },
    [seek],
  );

  const toggle = useCallback(() => {
    const t = tlRef.current;
    if (!t) return;
    if (playing) {
      setPlaying(false);
      return;
    }
    if (posRef.current >= t.totalBeats - 1e-6) seek(0);
    cursorRef.current = firstEventAt(t, posRef.current);
    setPlaying(true);
  }, [playing, seek]);

  // ---------- 示范：按速度自动推进 ----------
  useEffect(() => {
    if (!playing || prefs.mode !== 'listen') return;
    const t = tlRef.current;
    if (!t) return;
    let cancelled = false;
    let last = performance.now();
    const frame = (ts: number) => {
      if (cancelled) return;
      const dt = Math.min(0.12, (ts - last) / 1000);
      last = ts;
      const beatSec = 60 / (t.bpm * prefs.rate);
      const prev = posRef.current;
      let next = prev + dt / beatSec;
      while (cursorRef.current < t.events.length && t.events[cursorRef.current]!.beat < next) {
        const e = t.events[cursorRef.current]!;
        if (e.beat >= prev - 1e-6) {
          // 每个音按自己的时值响：双手谱里左右手时值不同
          for (const p of e.pitches) apiRef.current.playNote(p.midi, { ms: Math.max(140, p.len * beatSec * 1000 * 0.92), velocity: 0.85 });
        }
        cursorRef.current++;
      }
      if (prefs.metronome && Math.floor(next) !== Math.floor(prev)) {
        const m = t.measures[measureIndexAt(t, next)];
        apiRef.current.tick(!!m && next - m.start < 1);
      }
      const range = loopRangeOf(t, prefs, next);
      if (range && next >= range.b) {
        next = range.a;
        cursorRef.current = firstEventAt(t, next);
      } else if (next >= t.totalBeats) {
        posRef.current = t.totalBeats;
        setPos(t.totalBeats);
        setPlaying(false);
        return;
      }
      posRef.current = next;
      setPos(next);
      rafRef.current = requestAnimationFrame(frame);
    };
    rafRef.current = requestAnimationFrame(frame);
    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      synth.stopAll();
    };
  }, [playing, prefs]);

  // ---------- 跟手：弹对了才往下走 ----------
  const advanceTo = useCallback((index: number) => {
    const t = tlRef.current;
    if (!t) return;
    if (index >= t.events.length) {
      posRef.current = t.totalBeats;
      setPos(t.totalBeats);
      setPlaying(false);
      return;
    }
    const b = t.events[index]!.beat;
    posRef.current = b;
    setPos(b);
    cursorRef.current = index;
    followRef.current = null;
  }, []);

  const onKey = useCallback(
    (midi: number) => {
      const t = tlRef.current;
      if (!t || prefs.mode !== 'follow' || !playing) return;
      const idx = eventIndexAt(t, posRef.current);
      const need = targetMidis(t.events[idx]);
      if (!need.length) return;
      if (!followRef.current || followRef.current.eventIndex !== idx) {
        followRef.current = { eventIndex: idx, need: new Set(need), got: new Set() };
      }
      const s = followRef.current;
      if (s.need.has(midi)) {
        s.got.add(midi);
        if (s.got.size >= s.need.size) {
          setHits((h) => h + 1);
          advanceTo(idx + 1);
        }
      } else {
        setMisses((m) => m + 1);
      }
    },
    [prefs.mode, playing, advanceTo],
  );

  useEffect(() => {
    keyHandler.current = onKey;
  }, [onKey]);

  // 跟手模式下的休止符：等够时值自动往前走
  useEffect(() => {
    const t = tlRef.current;
    if (!playing || prefs.mode !== 'follow' || !t) return;
    const e = t.events[currentEvent];
    if (!e || !e.rest) return;
    const ms = Math.min(1500, Math.max(260, (e.len * 60000) / (t.bpm * prefs.rate)));
    const timer = window.setTimeout(() => advanceTo(currentEvent + 1), ms);
    return () => window.clearTimeout(timer);
  }, [playing, prefs.mode, prefs.rate, currentEvent, advanceTo]);

  // 钢琴批注：当前音高亮（带指法），下一个音淡化
  useEffect(() => {
    const t = tlRef.current;
    if (!t) {
      setMarks({});
      return;
    }
    const m: MarkMap = {};
    for (const p of t.events[currentEvent]?.pitches ?? []) {
      m[p.midi] = { label: p.finger ? String(p.finger) : p.name, sub: p.name, tone: 'root', dot: true };
    }
    for (const p of t.events[currentEvent + 1]?.pitches ?? []) {
      if (!(p.midi in m)) m[p.midi] = { label: p.finger ? String(p.finger) : undefined, sub: p.name, tone: 'dim', dot: true };
    }
    setMarks(m);
  }, [tl, currentEvent]);

  // 播放控制快捷键（不是弹琴：弹琴的键位在内层页 /music-keys）
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) toggle();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        step(-1);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        step(1);
      } else if (e.code === 'Home') {
        e.preventDefault();
        seek(0);
      } else if (e.key === '[') {
        setPrefs((p) => ({ ...p, loop: 'ab', loopA: posRef.current, loopB: Math.max(p.loopB, posRef.current + 1) }));
      } else if (e.key === ']') {
        setPrefs((p) => ({ ...p, loop: 'ab', loopB: posRef.current, loopA: Math.min(p.loopA, posRef.current - 1) }));
      } else if (e.key === 'l' || e.key === 'L') {
        setPrefs((p) => ({ ...p, loop: (p.loop === 'off' ? 'phrase' : p.loop === 'phrase' ? 'ab' : 'off') as LoopMode }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggle, step, seek]);

  const down = useCallback(
    (midi: number) => {
      synth.play(midi, timbre, 0.95);
      setLastNote(midi);
      setPressed((cur) => new Set(cur).add(midi));
      keyHandler.current?.(midi);
    },
    [timbre],
  );

  const up = useCallback((midi: number) => {
    synth.stop(midi);
    setPressed((cur) => {
      const next = new Set(cur);
      next.delete(midi);
      return next;
    });
  }, []);

  if (!tl) {
    return (
      <div className="lab-page">
        <InnerTop backTo="/music-practice" backLabel="曲目库" />
        <main className="lab-main">
          <section className="lab-work">
            <div className="pp-empty">
              <b>{loading ? '读取中…' : '找不到这首谱子'}</b>
              <p>
                {loading
                  ? '谱库还在读。'
                  : '它可能已经被删掉，或者链接里的 id 写错了。回曲目库看看现在有哪些谱子。'}
              </p>
              <Link className="q-btn" to="/music-practice">
                回曲目库
              </Link>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="lab-page">
      {/* 标题与基础信息都在顶栏这一行——页面不再另起页头，这一屏的高度全留给谱面。
          鼠标停在标题上（或键盘聚焦）展开悬浮层：副标题 + 谱面档案 + 谱面备注。 */}
      <InnerTop
        backTo="/music-practice"
        backLabel="曲目库"
        keysFrom={pathname}
        title={tl.title}
        meta={profile?.basics}
        panel={
          <div className="ppf-body">
            {tl.score.subtitle ? <p className="ppf-sub">{tl.score.subtitle}</p> : null}
            <div className="ppf-head">谱面档案</div>
            <dl className="ppf-list">
              {(profile?.facts ?? []).map((f) => (
                <div className="ppf-row" key={f.label}>
                  <dt>{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
            {tl.score.note ? <p className="ppf-note">{tl.score.note}</p> : null}
          </div>
        }
      />

      <main className="lab-main">
        <section className="lab-work lab-work--fit">
          <div className="pp-view">
            <PracticeStaff tl={tl} pos={pos} currentEvent={currentEvent} onSeek={seekEvent} />

            <PracticeTransport
              tl={tl}
              pos={pos}
              playing={playing}
              mode={prefs.mode}
              loop={prefs.loop}
              loopA={prefs.loopA}
              loopB={prefs.loopB}
              rate={prefs.rate}
              metronome={prefs.metronome}
              hits={hits}
              misses={misses}
              onPlayPause={toggle}
              onRestart={() => seek(0)}
              onStep={step}
              onSeek={seek}
              onMode={(mode) => {
                setPrefs((p) => ({ ...p, mode }));
                if (mode === 'follow') seek(posRef.current);
              }}
              onLoop={(loop) => setPrefs((p) => ({ ...p, loop }))}
              onSetA={() =>
                setPrefs((p) => ({
                  ...p,
                  loop: 'ab',
                  // A = 当前位置；B 必须落在 A 之后，否则把 B 抬到 A 之后（最小间隔 1 拍）
                  loopA: posRef.current,
                  loopB: Math.max(p.loopB, posRef.current + 1),
                }))
              }
              onSetB={() =>
                setPrefs((p) => ({
                  ...p,
                  loop: 'ab',
                  // B = 当前位置；**不动 A**。当前位置在 A 之前时把 B 抬到 A 之后，
                  // 而不是把 A 往前拉（那会让「设 B」悄悄改掉起点）或让区间反向、循环静默失效
                  loopB: Math.max(posRef.current, p.loopA + 1),
                  loopA: p.loopA,
                }))
              }
              onClearAB={() => setPrefs((p) => ({ ...p, loop: 'off', loopA: 0, loopB: 0 }))}
              onRate={(rate) => setPrefs((p) => ({ ...p, rate }))}
              onMetronome={(metronome) => setPrefs((p) => ({ ...p, metronome }))}
              onPhrase={(i) => {
                const p = tl.phrases[i];
                if (p) seek(p.start);
              }}
            />
          </div>
        </section>
      </main>

      <PianoDock
        marks={marks}
        pressed={pressed}
        onDown={down}
        onUp={up}
        keyboard={keyboard}
        timbre={timbre}
        setTimbre={setTimbre}
        volume={volume}
        setVolume={(v) => {
          setVolume(v);
          synth.setVolume(v);
        }}
        showKeys={false}
        lane
      />

      <OverlaySlot>
        <PracticeRoll tl={tl} pos={pos} currentEvent={currentEvent} />
      </OverlaySlot>
    </div>
  );
}
