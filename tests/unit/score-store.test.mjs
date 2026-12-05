// 练习谱的存储层：删掉内置示例后它不再出现，重新落盘同 id 就回来。
import assert from 'node:assert/strict';
import { test } from 'node:test';

const m = await import('../../src/modules/music-practice/scores-store.ts');
const { mergedScores, storedScores, removedScoreIds, MUSIC_SCORES_KEY, MUSIC_SCORES_REMOVED_KEY } = m;

test('内置示例被删后不再出现在谱库里', () => {
  const state = { [MUSIC_SCORES_KEY]: [], [MUSIC_SCORES_REMOVED_KEY]: ['ode-to-joy'] };
  const ids = mergedScores(state).map((s) => s.id);
  assert.ok(!ids.includes('ode-to-joy'));
  assert.ok(ids.includes('twinkle'), '没删的那几首还在');
});

test('落盘同 id = 恢复：删掉的谱重新出现，并盖掉默认值', () => {
  const mine = { id: 'ode-to-joy', title: '我的欢乐颂', key: 'C', timeSig: [4, 4], bpm: 96, measures: [[{ degree: 1, len: 4 }]] };
  const state = { [MUSIC_SCORES_KEY]: [mine], [MUSIC_SCORES_REMOVED_KEY]: [] };
  const found = mergedScores(state).find((s) => s.id === 'ode-to-joy');
  assert.equal(found.title, '我的欢乐颂');
  assert.equal(found.bpm, 96);
});

test('已删的 id 记录在 removed 表里，坏条目照样跳过', () => {
  const state = { [MUSIC_SCORES_KEY]: [{ nope: true }, 'bad'], [MUSIC_SCORES_REMOVED_KEY]: ['x', 5, 'y'] };
  assert.deepEqual(storedScores(state), []);
  assert.deepEqual(removedScoreIds(state), ['x', 'y']);
});
