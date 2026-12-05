// 钢琴坞「下落音符轨道」的高度计算：方向与上下限钉死在这里。
//
// 这条拽线在轨道与琴键之间，是轨道的下沿——所以往下拽轨道变高。
// 用户反馈过「效果和手势相反」（之前往下拽轨道反而缩短），这条方向不能改反。

import assert from 'node:assert/strict';
import { test } from 'node:test';

const lane = await import('../../src/web/frontend/components/piano/lane.ts');
const { LANE_MIN, LANE_MAX, KEYS_MIN, CHROME, SPLIT_H, laneHeightAfterDrag, laneRoom, dockHeightForLane } = lane;

test('拽线往下走轨道变高，往上走轨道变矮（方向跟手一致）', () => {
  assert.equal(laneHeightAfterDrag(120, 30), 150);
  assert.equal(laneHeightAfterDrag(120, -30), 90);
  assert.equal(laneHeightAfterDrag(120, 0), 120);
});

test('轨道高度有上下限', () => {
  assert.equal(laneHeightAfterDrag(120, -9999), LANE_MIN);
  assert.equal(laneHeightAfterDrag(120, 9999), LANE_MAX);
  assert.equal(laneHeightAfterDrag(LANE_MIN - 10, 5), LANE_MIN);
});

test('坞高留得住琴键：轨道要多少空间，坞就得有多高', () => {
  assert.equal(laneRoom(300), 300 - CHROME - SPLIT_H - KEYS_MIN);
  assert.equal(dockHeightForLane(186), 186 + CHROME + SPLIT_H + KEYS_MIN);
  // 轨道撞到坞的上限时，往下拖要把坞一起拉高，否则会「顶住不动」
  const want = 200;
  const need = dockHeightForLane(want);
  assert.ok(need > laneRoom(300));
  assert.equal(laneRoom(need), want);
});

test('轨道与琴键的净空始终为正：轨道再高也压不掉琴键', () => {
  for (const h of [190, 240, 300, 360, 420]) {
    const room = laneRoom(h);
    assert.ok(room <= h - CHROME - SPLIT_H - KEYS_MIN + 1e-9);
    if (room >= LANE_MIN) assert.ok(h - CHROME - SPLIT_H - room >= KEYS_MIN - 1e-9);
  }
});
