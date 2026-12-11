// 练习播放引擎：示范推进 / 跟手判对错 / 循环回卷 / 节拍器 / 进度落盘。
//
// 页面本身只负责「摆哪儿」；所有「什么时候走下一拍」都收在这里，
// 让示范与跟手两个模式共用同一套循环判定（activeLoop / wrapBeat / nextFollowIndex）。
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { activeLoop, nextFollowIndex, setLoopAnchor, wrapBeat } from './loop';
import {
  eventIndexAt,
  firstEventAtOrAfter,
  nearestEventBeat,
  phraseIndexAt,
  targetMidis,
  type PracticeTimeline,
} from './model';
import { DEFAULT_PREFS, loadPrefs, savePrefs, type FollowMode, type LoopMode, type PracticePrefs, type StaffView } from './storage';

export type EngineAudio = {
  /** 响一个音；ms 是这次发声的长度（示范播放按音符自己的时值给） */
  playNote: (midi: number, opts?: { ms?: number; velocity?: number }) => void;
  tick: (accent: boolean) => void;
  stopAll: () => void;
};

type FollowState = { eventIndex: number; need: Set<number>; got: Set<number> };

export function usePracticeEngine(tl: PracticeTimeline | null, audioRef: MutableRefObject<EngineAudio>) {
  const [prefs, setPrefs] = useState<PracticePrefs>(DEFAULT_PREFS);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [loops, setLoops] = useState(0);

  const tlRef = useRef<PracticeTimeline | null>(tl);
  tlRef.current = tl;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const playingRef = useRef(playing);
  playingRef.current = playing;

  const posRef = useRef(0);
  const cursorRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const followRef = useRef<FollowState | null>(null);

  // 换一首：载入它自己的进度与偏好
  useEffect(() => {
    const t = tlRef.current;
    if (!t) return;
    const p = loadPrefs(t.id, t.totalBeats);
    setPrefs(p);
    setPos(p.pos);
    posRef.current = p.pos;
    cursorRef.current = firstEventAtOrAfter(t, p.pos);
    followRef.current = null;
    setPlaying(false);
    setHits(0);
    setMisses(0);
    setLoops(0);
    document.title = `${t.title} · 跟手练习 · ms-po`;
  }, [tl?.id]);

  // 偏好变化 / 停止播放时落盘（播放中不写，避免每帧写 localStorage）
  useEffect(() => {
    const t = tlRef.current;
    if (!t) return;
    savePrefs(t.id, { ...prefs, pos: posRef.current });
  }, [prefs, playing, tl?.id]);

  const seek = useCallback((beat: number) => {
    const t = tlRef.current;
    if (!t) return;
    const b = Math.min(Math.max(0, beat), t.totalBeats);
    posRef.current = b;
    setPos(b);
    cursorRef.current = firstEventAtOrAfter(t, b);
    followRef.current = null;
  }, []);

  const step = useCallback(
    (delta: -1 | 1) => {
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
    if (playingRef.current) {
      setPlaying(false);
      return;
    }
    // 循环开着而人已经在区间外：直接从区间起点开始练，别先听一段过门再看它跳回去
    const range = activeLoop(t, prefsRef.current, posRef.current);
    if (range && (posRef.current < range.a - 1e-6 || posRef.current >= range.b - 1e-6)) {
      seek(range.a);
    } else if (posRef.current >= t.totalBeats - 1e-6) {
      seek(0);
    }
    cursorRef.current = firstEventAtOrAfter(t, posRef.current);
    followRef.current = null;
    setPlaying(true);
  }, [seek]);

  const restart = useCallback(() => seek(0), [seek]);

  // ---------- 示范：按速度自动推进（循环在这里回卷） ----------
  useEffect(() => {
    const t = tlRef.current;
    if (!playing || prefs.mode !== 'listen' || !t) return;
    const audio = audioRef.current;
    let cancelled = false;
    let last = performance.now();
    let lastCommit = 0;
    const beatSec = 60 / (t.bpm * prefs.rate);

    const sweep = (limit: number, floor: number) => {
      while (cursorRef.current < t.events.length) {
        const e = t.events[cursorRef.current]!;
        if (e.beat >= limit - 1e-9) break;
        if (e.beat >= floor - 1e-9) {
          // 每个音按自己的时值响：双手谱里左右手时值不同。
          // 延音线连到的后半段（held）不再击键，把整条线的时长算在前一个音上。
          for (const p of e.pitches) {
            if (p.held) continue;
            const len = p.tiedLen ?? p.len;
            audio.playNote(p.midi, { ms: Math.max(140, len * beatSec * 1000 * 0.96), velocity: 0.85 });
          }
        }
        cursorRef.current++;
      }
    };

    const frame = (ts: number) => {
      if (cancelled) return;
      const dt = Math.min(0.12, (ts - last) / 1000);
      last = ts;
      const prev = posRef.current;
      const raw = prev + dt / beatSec;
      // 用「推进前」的位置查区间，分句循环才会在跨过句尾时回到本句句首
      const range = activeLoop(t, prefs, prev);
      const { beat: next, wrapped } = wrapBeat(range, raw);

      if (wrapped && range) {
        sweep(range.b, prev); // 先把句尾剩下的音响完
        cursorRef.current = firstEventAtOrAfter(t, range.a);
        sweep(next, Number.NEGATIVE_INFINITY); // 再放回卷后这一小段
        setLoops((n) => n + 1);
      } else {
        sweep(next, prev);
      }

      if (prefs.metronome && Math.floor(next) !== Math.floor(prev)) {
        const m = t.measures[t.measures.findIndex((x) => next >= x.start - 1e-6 && next < x.start + x.beats)];
        audio.tick(!!m && next - m.start < 1);
      }

      if (!range && next >= t.totalBeats - 1e-6) {
        posRef.current = t.totalBeats;
        setPos(t.totalBeats);
        setPlaying(false);
        return;
      }
      posRef.current = next;
      // React 状态更新限到 ~30fps：发声靠 posRef 逐帧调度，不受影响；
      // 但谱面 / 面板不必每帧重渲染，长谱播放才不会掉帧。
      if (ts - lastCommit >= 33) {
        lastCommit = ts;
        setPos(next);
      }
      rafRef.current = requestAnimationFrame(frame);
    };
    rafRef.current = requestAnimationFrame(frame);
    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      audio.stopAll();
    };
  }, [playing, prefs, audioRef]);

  // ---------- 跟手：弹对了才往下走（越过循环终点回到起点） ----------
  const advance = useCallback((fromIndex: number) => {
    const t = tlRef.current;
    if (!t) return;
    const range = activeLoop(t, prefsRef.current, posRef.current);
    const target = nextFollowIndex(t, range, fromIndex + 1);
    if (target >= t.events.length) {
      posRef.current = t.totalBeats;
      setPos(t.totalBeats);
      setPlaying(false);
      followRef.current = null;
      return;
    }
    if (target <= fromIndex) setLoops((n) => n + 1);
    const b = t.events[target]!.beat;
    posRef.current = b;
    setPos(b);
    cursorRef.current = target;
    followRef.current = null;
  }, []);

  const press = useCallback(
    (midi: number) => {
      const t = tlRef.current;
      const p = prefsRef.current;
      if (!t || p.mode !== 'follow' || !playingRef.current) return;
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
          advance(idx);
        }
      } else {
        setMisses((m) => m + 1);
      }
    },
    [advance],
  );

  // 跟手模式下「不用按键的格子」：休止符，以及延音线连到的后半段——等够时值自动往前走
  const currentEvent = tl ? eventIndexAt(tl, pos) : -1;
  useEffect(() => {
    const t = tlRef.current;
    if (!playing || prefs.mode !== 'follow' || !t) return;
    const e = t.events[currentEvent];
    if (!e || (!e.rest && targetMidis(e).length)) return;
    const ms = Math.min(1500, Math.max(260, (e.len * 60000) / (t.bpm * prefs.rate)));
    const timer = window.setTimeout(() => advance(currentEvent), ms);
    return () => window.clearTimeout(timer);
  }, [playing, prefs.mode, prefs.rate, currentEvent, advance]);

  // 跟手模式没有自动推进的时钟，节拍器要单独跑
  useEffect(() => {
    const t = tlRef.current;
    if (!playing || prefs.mode !== 'follow' || !prefs.metronome || !t) return;
    const audio = audioRef.current;
    let lastBeat = Math.floor(posRef.current);
    const timer = window.setInterval(() => {
      const b = Math.floor(posRef.current + 1e-6);
      if (b === lastBeat) return;
      lastBeat = b;
      const m = t.measures.find((x) => b >= x.start - 1e-6 && b < x.start + x.beats);
      audio.tick(!!m && b - m.start < 1);
    }, 30);
    return () => window.clearInterval(timer);
  }, [playing, prefs.mode, prefs.metronome, audioRef]);

  // ---------- 循环 / 模式 / 速度 ----------
  const setLoop = useCallback(
    (mode: LoopMode) => {
      const t = tlRef.current;
      if (!t) return;
      const next = { ...prefsRef.current, loop: mode };
      setPrefs(next);
      // 打开循环时如果人已经在区间外，直接送到区间起点——否则第一圈会先听一段无关的过门
      const r = activeLoop(t, next, posRef.current);
      if (mode !== 'off' && r && (posRef.current < r.a - 1e-6 || posRef.current >= r.b - 1e-6)) seek(r.a);
    },
    [seek],
  );

  const setAnchor = useCallback((which: 'a' | 'b') => {
    const t = tlRef.current;
    if (!t) return;
    const beat = nearestEventBeat(t, posRef.current);
    setPrefs((p) => ({ ...p, ...setLoopAnchor(p, which, beat, t.totalBeats) }));
  }, []);

  const clearAB = useCallback(() => {
    setPrefs((p) => ({ ...p, loop: 'off', loopA: 0, loopB: 0, loopMark: 'none' }));
  }, []);

  const setMode = useCallback((mode: FollowMode) => {
    followRef.current = null;
    setPrefs((p) => ({ ...p, mode }));
  }, []);
  const setRate = useCallback((rate: number) => setPrefs((p) => ({ ...p, rate })), []);
  const setMetronome = useCallback((metronome: boolean) => setPrefs((p) => ({ ...p, metronome })), []);
  const setView = useCallback((view: StaffView) => setPrefs((p) => ({ ...p, view })), []);

  // 区间对象只随「模式 / 落点 / 当前句」变化，不随每帧的 pos 重建——
  // 下游（谱面色带、面板读数）才能稳定跳过无关重渲染。
  const phraseIdx = tl ? phraseIndexAt(tl, pos) : -1;
  const loopRange = useMemo(() => {
    if (!tl) return null;
    const anchor = prefs.loop === 'phrase' ? (tl.phrases[phraseIdx]?.start ?? 0) : 0;
    return activeLoop(tl, prefs, anchor);
  }, [tl, prefs.loop, prefs.loopA, prefs.loopB, prefs.loopMark, phraseIdx]);

  return {
    prefs,
    playing,
    pos,
    hits,
    misses,
    loops,
    currentEvent,
    loopRange,
    seek,
    step,
    toggle,
    restart,
    press,
    setLoop,
    setAnchor,
    clearAB,
    setMode,
    setRate,
    setMetronome,
    setView,
  };
}

export type PracticeEngine = ReturnType<typeof usePracticeEngine>;