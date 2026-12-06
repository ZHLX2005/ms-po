// 练习谱五线谱排版的纯函数单测：分行、谱表归属、加线、连梁分组与梁线几何、延音线、游标。
// 排版算错不会报错，只会「画得难看 / 连梁连错手」，所以单独钉住。
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { buildTimeline } = await import('../../src/web/frontend/pages/music-practice/model.ts');
const L = await import('../../src/web/frontend/pages/music-practice/staffLayout.ts');
const { HEAD_W, INSET, PER_SYSTEM, W, beamGeom, beamGroups, buildLayout, clefOfStaff, collectGlyphs, cursorX, ledgerSteps, staffOfClef, tiePath } = L;

const single = {
  id: 's',
  title: '单手',
  key: 'C',
  timeSig: [4, 4],
  bpm: 90,
  measures: Array.from({ length: 8 }, () => [
    { degree: 1, len: 1 },
    { degree: 2, len: 1 },
    { degree: 3, len: 1 },
    { degree: 4, len: 1 },
  ]),
};

const twoHand = {
  id: 'g',
  title: '双手',
  key: 'Eb',
  timeSig: [4, 4],
  bpm: 76,
  clef: 'grand',
  measures: [
    { R: [{ degree: 3, len: 0.25 }, { degree: 4, len: 0.25 }, { degree: 5, len: 0.25 }, { degree: 6, len: 0.25 }, { degree: 5, len: 2 }], L: [{ degree: 1, len: 4 }], marks: ['mf'] },
    { R: [{ degree: 5, len: 4 }], L: [{ degree: 1, len: 2 }, { degree: 5, len: 2 }] },
  ],
};

test('分行：每行 4 小节，8 小节排成 2 行；单谱表不给连谱号留位', () => {
  const tl = buildTimeline(single);
  const layout = buildLayout(tl);
  assert.equal(layout.staves, 1);
  assert.equal(layout.systems.length, 2);
  assert.deepEqual(layout.systems.map((s) => s.boxes.length), [PER_SYSTEM, PER_SYSTEM]);
  assert.equal(layout.height, 2 * layout.sysH + 12);
  assert.equal(layout.left, 6);
  assert.equal(layout.headW, HEAD_W);
  // 每行铺满：最后一个小节的右边界贴着 RIGHT_PAD
  const last = layout.systems[0].boxes.at(-1);
  assert.ok(Math.abs(last.x + last.w - (W - L.RIGHT_PAD)) < 1e-6);
});

test('大谱表：两行谱表，调号越多行首越宽；拍号 x 跟着行首走', () => {
  const tl = buildTimeline(twoHand);
  const layout = buildLayout(tl);
  assert.equal(layout.staves, 2);
  assert.equal(layout.left, 20);
  assert.equal(layout.headW, HEAD_W + 14); // 3 个降号不超过 4 个，不额外加宽
  assert.equal(layout.tsX, layout.headW - 24);
  assert.equal(staffOfClef(tl, 'treble'), 0);
  assert.equal(staffOfClef(tl, 'bass'), 1);
  assert.equal(clefOfStaff(tl, 0), 'treble');
  assert.equal(clefOfStaff(tl, 1), 'bass');
  const singleTl = buildTimeline(single);
  assert.equal(staffOfClef(singleTl, 'bass'), 0);
  assert.equal(clefOfStaff(singleTl, 1), 'treble');
});

test('加线：五线之内不加，越界按偶数步往外补', () => {
  assert.deepEqual(ledgerSteps(0), []);
  assert.deepEqual(ledgerSteps(8), []);
  assert.deepEqual(ledgerSteps(-2), [-2]);
  assert.deepEqual(ledgerSteps(-4), [-2, -4]);
  assert.deepEqual(ledgerSteps(10), [10]);
  assert.deepEqual(ledgerSteps(12), [10, 12]);
});

test('游标：小节内按拍连续走，跨小节换行', () => {
  const tl = buildTimeline(single);
  const layout = buildLayout(tl);
  const at0 = cursorX(layout, tl, 0);
  const box = layout.systems[0].boxes[0];
  assert.equal(at0.sys.index, 0);
  assert.ok(Math.abs(at0.x - (box.x + INSET)) < 1e-6);
  const mid = cursorX(layout, tl, 2);
  assert.ok(mid.x > at0.x && mid.x < box.x + box.w);
  const late = cursorX(layout, tl, 20);
  assert.equal(late.sys.index, 1);
});

test('双手：同一拍的左右手落到各自谱表，同一 x 不互相挤开', () => {
  const tl = buildTimeline(twoHand);
  const layout = buildLayout(tl);
  const glyphs = collectGlyphs(layout.systems[0], tl, layout.staves).filter((g) => g.slot.e.measure === 0);
  const right = glyphs.filter((g) => g.item.hand === 'R');
  const left = glyphs.filter((g) => g.item.hand === 'L');
  assert.equal(right.length, 5);
  assert.equal(left.length, 1);
  assert.ok(right.every((g) => g.staff === 0));
  assert.ok(left.every((g) => g.staff === 1));
  assert.equal(right[0].x, left[0].x); // 同一拍上下对齐
});

test('连梁分组：同小节同拍同谱表同手的八分 / 十六分才连；孤零零一个不连', () => {
  const tl = buildTimeline(twoHand);
  const layout = buildLayout(tl);
  const glyphs = collectGlyphs(layout.systems[0], tl, layout.staves).filter((g) => g.slot.e.measure === 0);
  const groups = beamGroups(glyphs);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].glyphs.length, 4);
  assert.equal(groups[0].staff, 0);
  assert.deepEqual(groups[0].glyphs.map((g) => g.item.value), ['sixteenth', 'sixteenth', 'sixteenth', 'sixteenth']);

  // 一拍里只有一个八分：不分组（画符尾）
  const lone = buildTimeline({
    ...single,
    measures: [[{ degree: 1, len: 0.5 }, { degree: 2, len: 3.5 }]],
  });
  const loneLayout = buildLayout(lone);
  assert.equal(beamGroups(collectGlyphs(loneLayout.systems[0], lone, loneLayout.staves)).length, 0);
});

test('连梁几何：每个符干都够长，十六分有第二条梁，梁线从首音连到末音', () => {
  const tl = buildTimeline(twoHand);
  const layout = buildLayout(tl);
  const sys = layout.systems[0];
  const [group] = beamGroups(collectGlyphs(sys, tl, layout.staves));
  const geom = beamGeom(group, sys.top);
  assert.equal(geom.stems.length, 4);
  for (const s of geom.stems) {
    assert.ok(Math.abs(s.y1 - s.y0) >= 30, `符干 ${Math.abs(s.y1 - s.y0)} < 30`);
  }
  assert.equal(geom.from.x, geom.stems[0].x);
  assert.equal(geom.to.x, geom.stems.at(-1).x);
  assert.equal(geom.seconds.length, 1); // 四个十六分连成一条第二梁
});

test('延音线：一条从 x1 到 x2 的二次曲线，方向由 dir 决定', () => {
  const down = tiePath(10, 60, 100, 1);
  const up = tiePath(10, 60, 100, -1);
  assert.match(down, /^M 10 100 Q /);
  assert.match(down, / 60 100$/);
  assert.ok(down.includes('Q 35 '));
  assert.notEqual(down, up);
});

test('谱面任意位置命中：x 换算成拍，行首 / 行尾空白也算数', () => {
  const tl = buildTimeline(single); // 8 小节 × 4 拍，默认 4 小节一行
  const layout = buildLayout(tl);
  const sys = layout.systems[0];
  const b0 = sys.boxes[0];
  const b1 = sys.boxes[1];
  const W = 1000;

  // 小节盒正中 = 这一小节第 2 拍（4/4 的中间）
  const mid = L.hitTestStaff(layout, b0.x + b0.w / 2, sys.top + 50);
  assert.equal(mid.system, 0);
  assert.equal(mid.measure, 0);
  assert.ok(Math.abs(mid.beat - 2) < 1e-6, `mid beat=${mid.beat}`);

  // 小节左沿（谱表内侧）= 小节开头
  const start = L.hitTestStaff(layout, b0.x + 18, sys.top + 50);
  assert.ok(Math.abs(start.beat - b0.start) < 1e-6);

  // 小节交界：落在下一小节盒里 → 下一小节开头
  const seam = L.hitTestStaff(layout, b1.x + 1, sys.top + 50);
  assert.equal(seam.measure, 1);
  assert.ok(Math.abs(seam.beat - b1.start) < 1e-6);

  // 行首（谱号 / 调号区）与行尾空白：吸附到第一小节开头 / 最后一小节结尾
  assert.deepEqual(L.hitTestStaff(layout, 2, sys.top + 50), { system: 0, measure: 0, beat: 0 });
  const last = sys.boxes[sys.boxes.length - 1];
  const tail = L.hitTestStaff(layout, W - 1, sys.top + 50);
  assert.equal(tail.measure, last.index);
  assert.ok(Math.abs(tail.beat - (last.start + last.beats)) < 1e-6);

  // 纵向：点在两行之间取最近一行；点在整首谱上方 = 第一行
  const second = layout.systems[1];
  assert.equal(L.hitTestStaff(layout, b0.x + 10, second.top + 20).system, 1);
  assert.equal(L.hitTestStaff(layout, b0.x + 10, 0).system, 0);
  assert.equal(L.hitTestStaff(layout, b0.x + 10, layout.height + 80).system, layout.systems.length - 1);
});
