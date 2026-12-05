// 低音谱号的几何：F clef 的锚点是「两个点夹住第四线」，这条不变量必须钉死。
import assert from 'node:assert/strict';
import { test } from 'node:test';

const m = await import('../../src/web/frontend/pages/music-practice/components/clefGeometry.ts');
const { fClefGeometry } = m;

const U = 12; // 一条谱线的间距
const FOURTH = 152; // 低音谱表第四线的 y（底线 188 - 3 × 12）

test('F clef：两个点精确夹住第四线', () => {
  const g = fClefGeometry(18, FOURTH, U);
  const mid = (g.dotYTop + g.dotYBottom) / 2;
  assert.equal(mid, FOURTH);
  // 两点上下对称
  assert.equal(Math.round((FOURTH - g.dotYTop) * 1000) / 1000, Math.round((g.dotYBottom - FOURTH) * 1000) / 1000);
  // 点距约一个线距（标准 F clef 的两点间距）
  assert.ok(Math.abs(g.dotYBottom - g.dotYTop - U) < 0.6);
});

test('F clef：圆头以第四线为中心（略偏上），两个点在圆头右侧', () => {
  const g = fClefGeometry(18, FOURTH, U);
  assert.ok(Math.abs(g.headCy - FOURTH) < 0.3 * U);
  assert.ok(g.dotX > g.headCx + g.headR);
  assert.equal(g.dotX, g.dotX);
});

test('F clef：锚点随谱线位置平移，几何关系不变', () => {
  const a = fClefGeometry(18, 152, U);
  const b = fClefGeometry(18, 400, U);
  assert.equal(b.dotYTop - a.dotYTop, 248);
  assert.equal((b.dotYTop + b.dotYBottom) / 2, 400);
  assert.equal(b.headCy - a.headCy, 248);
});
