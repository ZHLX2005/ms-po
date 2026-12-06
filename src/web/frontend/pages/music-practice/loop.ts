// 循环的纯逻辑（可单测）：当前区间、越界回卷、跟手模式的下一音、A/B 两点归一化。
//
// 之前的实现只在示范播放的 rAF 里判断循环，而且用「推进后的位置」反查分句——
// 跨过句尾时 phraseIndexAt 已经返回下一句，所以「本句循环」除了最后一句永远不生效；
// 跟手模式则完全不看循环。两个模式现在共用这里的同一套判定。
import { firstEventAtOrAfter, phraseIndexAt, type PracticeTimeline } from './model';
import type { PracticePrefs } from './storage';

export type LoopRange = { a: number; b: number };
/** 设 A/B 的两个落点：none 未设、a 只设了起点、b 只设了终点、both 两句都齐。 */
export type LoopMark = 'none' | 'a' | 'b' | 'both';

const EPS = 1e-6;
/** A 与 B 至少隔一拍：亚拍区间在面板上读作「0 拍」，而且循环同一个音没有练习价值。 */
export const MIN_LOOP_SPAN = 1;

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.min(hi, Math.max(lo, v));
}

/** A/B 是否已经构成一个可用的区间。旧存档没有 loopMark，按跨度推断。 */
export function abReady(prefs: PracticePrefs): boolean {
  return prefs.loopB - prefs.loopA > EPS;
}

export function loopMarkOf(prefs: PracticePrefs): LoopMark {
  if (prefs.loopMark) return prefs.loopMark;
  return abReady(prefs) ? 'both' : 'none';
}

/**
 * 当前位置所处的循环区间。
 * - `ab`：用户设定的 A–B（两点必须都设过、且 B 在 A 之后）。
 * - `phrase`：**用当前位置所在的句子**取区间。推进时用「推进前」的位置查，
 *   才能在这一句的最后一步跨过句尾；用推进后的位置查会在跨句瞬间切到下一句。
 */
export function activeLoop(tl: PracticeTimeline, prefs: PracticePrefs, beat: number): LoopRange | null {
  if (prefs.loop === 'ab') return abReady(prefs) ? { a: prefs.loopA, b: prefs.loopB } : null;
  if (prefs.loop === 'phrase') {
    const p = tl.phrases[phraseIndexAt(tl, beat)];
    if (!p || p.end - p.start <= EPS) return null;
    return { a: p.start, b: p.end };
  }
  return null;
}

/**
 * 示范播放推进：越过区间终点就回到起点，并保留超出的那一小段——
 * 每圈都从 B 之后「吃掉」一点点的话，节奏会越跑越慢。
 */
export function wrapBeat(range: LoopRange | null, next: number): { beat: number; wrapped: boolean } {
  if (!range) return { beat: next, wrapped: false };
  const span = range.b - range.a;
  if (span <= EPS || next < range.b - EPS) return { beat: next, wrapped: false };
  const over = Math.min(span, Math.max(0, next - range.b));
  return { beat: range.a + over, wrapped: true };
}

/**
 * 跟手模式走到某个事件之后，下一个该练的事件。
 * 越过循环终点时回到起点事件；否则照常前进，到结尾返回 events.length（表示练完）。
 */
export function nextFollowIndex(tl: PracticeTimeline, range: LoopRange | null, index: number): number {
  if (index >= tl.events.length) {
    if (!range) return tl.events.length;
    return firstEventAtOrAfter(tl, range.a);
  }
  const next = tl.events[index]!;
  if (range && next.beat >= range.b - EPS) return firstEventAtOrAfter(tl, range.a);
  return index;
}

/**
 * 设 A / 设 B：两个落点是一对「不分先后的端点」，最后总是排成 a < b。
 * 只设了一个点时不构成区间（避免「设 A 立刻出现一个 1 拍的假循环」），
 * 第二个点落下才真正开始循环。若第二个点落在第一个点前面，两点交换位置——
 * 这比「悄悄把 A 拉到 B 前面」更符合用户按下的那一下。
 */
export function setLoopAnchor(
  prefs: PracticePrefs,
  which: 'a' | 'b',
  beat: number,
  totalBeats: number,
  minSpan = MIN_LOOP_SPAN,
): Pick<PracticePrefs, 'loopA' | 'loopB' | 'loopMark' | 'loop'> {
  const pos = clamp(beat, 0, Math.max(0, totalBeats));
  const mark = loopMarkOf(prefs);
  let a = clamp(prefs.loopA, 0, totalBeats);
  let b = clamp(prefs.loopB, 0, totalBeats);
  let next: LoopMark;

  if (which === 'a') {
    a = pos;
    if (mark === 'b' || mark === 'both') {
      if (b < a) [a, b] = [b, a];
      next = 'both';
    } else {
      next = 'a';
    }
  } else {
    b = pos;
    if (mark === 'a' || mark === 'both') {
      if (b < a) [a, b] = [b, a];
      next = 'both';
    } else {
      next = 'b';
    }
  }

  if (next === 'both' && b - a < minSpan) {
    // 两个落点几乎重合：不构造 0.25 拍的空循环（那会以极小跨度反复触发同一个音），
    // 保持这次按下之前的状态，让用户把位置挪开再按。
    return { loopA: prefs.loopA, loopB: prefs.loopB, loopMark: mark, loop: 'ab' };
  }

  // 按 A / B 本身就是在说「我要用 A–B 循环」：单点落下时也切到 ab，
  // 右侧面板才会立刻显示「已设 A，再按 B」，而不是按了键毫无反应。
  return { loopA: a, loopB: b, loopMark: next, loop: 'ab' };
}