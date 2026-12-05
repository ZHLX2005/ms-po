// 五线谱坐标的唯一事实来源：step 换算、线间命名、加线、出题池。
// 这些数字一旦错了，谱面会「看起来能画」但所有音都偏一格，所以单独钉住。
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { CLEF_BOTTOM, diaOf, ledgerSteps, midiOfStep, stepLabel, stepOf, drillPool, keySigPcs, keySigSteps, accidentalInKey } = await import(
  '../../src/web/frontend/components/theory/staff.ts'
);

test('谱表底线：高音 E4=64 / 低音 G2=43，第 0 步就是底线', () => {
  assert.equal(CLEF_BOTTOM.treble, 64);
  assert.equal(CLEF_BOTTOM.bass, 43);
  assert.equal(stepOf(64, 'treble'), 0);
  assert.equal(stepOf(43, 'bass'), 0);
});

test('中央 C：高音谱表下加一线（-2），低音谱表上加一线（10）', () => {
  assert.equal(stepOf(60, 'treble'), -2);
  assert.equal(stepOf(60, 'bass'), 10);
});

test('线 / 间交替：G4 高音二线、F4 一间；每步差半格', () => {
  assert.equal(stepOf(67, 'treble'), 2);
  assert.equal(stepOf(65, 'treble'), 1);
  assert.equal(diaOf(67) - diaOf(65), 1);
});

test('midiOfStep 是 stepOf 的逆运算（自然音范围内）', () => {
  for (const clef of ['treble', 'bass']) {
    for (let step = -4; step <= 12; step++) {
      assert.equal(stepOf(midiOfStep(step, clef), clef), step, `${clef} step ${step}`);
    }
  }
});

test('位置名：一线 / 一间 / 下加一线 / 上加二线，不能出现 0.5 间', () => {
  assert.equal(stepLabel(0), '1线');
  assert.equal(stepLabel(1), '1间');
  assert.equal(stepLabel(8), '5线');
  assert.equal(stepLabel(-2), '下加1线');
  assert.equal(stepLabel(-4), '下加2线');
  assert.equal(stepLabel(9), '上加1间');
  assert.equal(stepLabel(10), '上加1线');
  assert.equal(stepLabel(12), '上加2线');
  for (let step = -6; step <= 14; step++) {
    assert.ok(!stepLabel(step).includes('.'), `${step} 的位置名不能带小数`);
  }
});

test('加线：C4 下加一线、C6 上加二线；五线之内不加线', () => {
  assert.deepEqual(ledgerSteps(-2), [-2]);
  assert.deepEqual(ledgerSteps(-4), [-2, -4]);
  assert.deepEqual(ledgerSteps(10), [10]);
  assert.deepEqual(ledgerSteps(12), [10, 12]);
  assert.deepEqual(ledgerSteps(4), []);
});

test('出题池只收落在 -2..10 的白键，且不重复', () => {
  const pool = drillPool({ clef: 'treble', lowMidi: 60, highMidi: 81, rounds: 8 });
  assert.ok(pool.length > 0);
  assert.equal(new Set(pool).size, pool.length);
  for (const midi of pool) {
    const step = stepOf(midi, 'treble');
    assert.ok(step >= -2 && step <= 10, `midi ${midi} 超出谱表`);
    assert.ok(![1, 3, 6, 8, 10].includes(midi % 12), `midi ${midi} 不该是黑键`);
  }
});

test('调号：D 大调两个升号 = F♯ + C♯，且画在标准位置', () => {
  const d = { type: 'sharp', count: 2 };
  assert.deepEqual([...keySigPcs(d)].sort((a, b) => a - b), [1, 6]);
  assert.deepEqual(keySigSteps('treble', d), [8, 5]);
  assert.deepEqual(keySigSteps('bass', d), [6, 3]);
});

test('调号：降号顺序与升号相反，F 大调一个降号是 B♭', () => {
  const f = { type: 'flat', count: 1 };
  assert.deepEqual([...keySigPcs(f)], [10]);
  assert.deepEqual(keySigSteps('treble', f), [4]);
  const seven = { type: 'flat', count: 7 };
  assert.deepEqual([...keySigPcs(seven)], [10, 3, 8, 1, 6, 11, 4]);
  assert.deepEqual(keySigSteps('bass', seven), [2, 5, 1, 4, 0, 3, -1]);
});

test('调号：7 个升号的 G♯ 写在谱表上方一间，不画加线', () => {
  assert.deepEqual(keySigSteps('treble', { type: 'sharp', count: 7 }), [8, 5, 9, 6, 3, 7, 4]);
});

test('调号覆盖的临时记号不重复画：D 大调里的 F♯ / C♯ 无记号，调外黑键才有', () => {
  const d = { type: 'sharp', count: 2 };
  assert.equal(accidentalInKey(78, d), undefined);
  assert.equal(accidentalInKey(73, d), undefined);
  assert.equal(accidentalInKey(75, d), '♯');
  assert.equal(accidentalInKey(78, undefined), '♯');
});
