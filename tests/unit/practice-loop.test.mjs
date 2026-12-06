// 循环逻辑单测：分句区间、越界回卷、跟手回卷、A/B 两点归一化。
// 「本句循环除最后一句外不生效」曾经是真 bug，所以分句回归必须钉住。
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { buildTimeline } = await import('../../src/web/frontend/pages/music-practice/model.ts');
const { activeLoop, wrapBeat, nextFollowIndex, setLoopAnchor, abReady, loopMarkOf } = await import(
  '../../src/web/frontend/pages/music-practice/loop.ts'
);
const { measureRangeLabel } = await import('../../src/web/frontend/pages/music-practice/model.ts');

const bar = [{ degree: 1, len: 1 }, { degree: 2, len: 1 }, { degree: 3, len: 1 }, { degree: 4, len: 1 }];
const score = {
  title: '循环',
  key: 'C',
  timeSig: [4, 4],
  bpm: 90,
  measures: Array.from({ length: 4 }, () => bar),
  phrases: [
    { name: '句 1', from: 0, to: 2 },
    { name: '句 2', from: 2, to: 4 },
  ],
};
const tl = buildTimeline(score); // 16 个事件，拍 0..15；句 1 = [0,8)，句 2 = [8,16)
const prefs = (over) => ({
  pos: 0,
  rate: 1,
  loop: 'off',
  loopA: 0,
  loopB: 0,
  loopMark: 'none',
  mode: 'listen',
  metronome: false,
  view: 'fit',
  ...over,
});

test('分句循环：任意位置都取「这一句」，不是「推进后的下一句」', () => {
  assert.deepEqual(activeLoop(tl, prefs({ loop: 'phrase' }), 0), { a: 0, b: 8 });
  assert.deepEqual(activeLoop(tl, prefs({ loop: 'phrase' }), 5), { a: 0, b: 8 });
  assert.deepEqual(activeLoop(tl, prefs({ loop: 'phrase' }), 8), { a: 8, b: 16 });
  assert.deepEqual(activeLoop(tl, prefs({ loop: 'phrase' }), 15.5), { a: 8, b: 16 });
  assert.equal(activeLoop(tl, prefs({ loop: 'off' }), 5), null);
});

test('越界回卷：保留超出的那一小段，节奏不会每圈变慢', () => {
  const range = { a: 0, b: 8 };
  assert.deepEqual(wrapBeat(range, 7.9), { beat: 7.9, wrapped: false });
  const w1 = wrapBeat(range, 8.1);
  assert.equal(w1.wrapped, true);
  assert.ok(Math.abs(w1.beat - 0.1) < 1e-9);
  const w2 = wrapBeat(range, 9.5);
  assert.ok(Math.abs(w2.beat - 1.5) < 1e-9);
  assert.deepEqual(wrapBeat(null, 9.5), { beat: 9.5, wrapped: false });
  // 超出超过一圈也不会跑出区间
  assert.deepEqual(wrapBeat(range, 20), { beat: 8, wrapped: true });
});

test('跟手模式也会回卷：句尾的下一音回到句首，而不是继续往后/直接结束', () => {
  const phrase1 = { a: 0, b: 8 };
  const idxLast = 7; // 拍 7，句 1 的最后一个事件
  assert.equal(nextFollowIndex(tl, phrase1, idxLast + 1), 0);
  assert.equal(nextFollowIndex(tl, phrase1, 3), 3);
  // 没有循环：走到结尾就返回 events.length（表示练完）
  assert.equal(nextFollowIndex(tl, null, tl.events.length), tl.events.length);
  assert.equal(nextFollowIndex(tl, null, 3), 3);
  // 第二句从拍 8 开始，回卷到该句第一个事件
  assert.equal(nextFollowIndex(tl, { a: 8, b: 16 }, 16), 8);
});

test('A/B：先设 A 再设 B 才构成区间；只设一个点不伪造循环', () => {
  let p = prefs();
  let r = setLoopAnchor(p, 'a', 4, 16);
  assert.deepEqual([r.loopA, r.loopB, r.loopMark, r.loop], [4, 0, 'a', 'ab']);
  assert.equal(abReady({ ...p, ...r }), false);

  p = { ...p, ...r };
  r = setLoopAnchor(p, 'b', 12, 16);
  assert.deepEqual([r.loopA, r.loopB, r.loopMark, r.loop], [4, 12, 'both', 'ab']);
  assert.equal(abReady({ ...p, ...r }), true);
});

test('A/B：第二点落在第一点前面时交换两点，而不是悄悄改掉起点', () => {
  const setA = { ...prefs(), loopA: 10, loopB: 0, loopMark: 'a' };
  const r = setLoopAnchor(setA, 'b', 4, 16);
  assert.deepEqual([r.loopA, r.loopB, r.loopMark], [4, 10, 'both']);

  // 先设 B 也一样：之后设 A 落在 B 后面 → 交换
  const setB = { ...prefs(), loopA: 0, loopB: 6, loopMark: 'b' };
  const r2 = setLoopAnchor(setB, 'a', 12, 16);
  assert.deepEqual([r2.loopA, r2.loopB, r2.loopMark], [6, 12, 'both']);
});

test('A/B：两点落在同一个音上时不构造 0.25 拍的空循环，保持单点等用户挪开', () => {
  const onlyA = { ...prefs(), loopA: 6, loopB: 0, loopMark: 'a' };
  const r = setLoopAnchor(onlyA, 'b', 6, 16);
  assert.deepEqual([r.loopA, r.loopB, r.loopMark], [6, 0, 'a']);
  assert.equal(abReady({ ...onlyA, ...r }), false);

  // 亚拍（0.5 拍）也不行：最小跨度是一拍
  const sub = setLoopAnchor(onlyA, 'b', 6.5, 16);
  assert.deepEqual([sub.loopA, sub.loopB, sub.loopMark], [6, 0, 'a']);

  // 挪开一拍再设就成立
  const moved = setLoopAnchor(onlyA, 'b', 7, 16);
  assert.deepEqual([moved.loopA, moved.loopB, moved.loopMark], [6, 7, 'both']);
});

test('旧存档：有跨度但没有 loopMark 时按「两点齐全」读', () => {
  const legacy = { pos: 0, rate: 1, loop: 'ab', loopA: 2, loopB: 6, mode: 'listen', metronome: false, view: 'fit' };
  assert.equal(loopMarkOf(legacy), 'both');
  assert.equal(loopMarkOf({ ...legacy, loopB: 2 }), 'none');
});

test('区间读数：同一小节只写一次，跨小节才写 N–M；B 落在下一小节开头 = 上一小节末尾', () => {
  assert.equal(measureRangeLabel(tl, 0, 4), '第 1 小节');
  assert.equal(measureRangeLabel(tl, 0, 8), '第 1–2 小节');
  assert.equal(measureRangeLabel(tl, 5, 6), '第 2 小节');
  assert.equal(measureRangeLabel(tl, 9, 15), '第 3–4 小节');
});
