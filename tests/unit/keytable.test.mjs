// 调号表的纯函数单测：15 个调号、音名拼写、七个音级、识别规则。
// 这些算错不会报错，只会「把 E♭ 大调写成 D♯ 大调」——正是读谱最容易被带偏的地方。
import assert from 'node:assert/strict';
import { test } from 'node:test';

const K = await import('../../src/web/frontend/components/theory/keytable.ts');
const { KEY_TABLE, accidentalNames, degreeCells, keySigOf, keySigText, markMapOfRow, recognition, spellScale, tonicLabel } = K;

const row = (name) => KEY_TABLE.find((k) => k.name === name);

test('15 个调号：五度圈 -7…+7 连续，升降号数与位置一一对应', () => {
  assert.equal(KEY_TABLE.length, 15);
  assert.deepEqual(KEY_TABLE.map((k) => k.order), Array.from({ length: 15 }, (_, i) => i - 7));
  assert.deepEqual(KEY_TABLE.filter((k) => k.type === 'sharp').map((k) => k.count), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(KEY_TABLE.filter((k) => k.type === 'flat').map((k) => k.count), [7, 6, 5, 4, 3, 2, 1]);
  assert.equal(row('C').count, 0);
  assert.equal(keySigOf(row('C')), undefined);
  assert.deepEqual(keySigOf(row('E♭')), { type: 'flat', count: 3 });
});

test('调号里具体是哪些音：升号按 F C G D A E B，降号按 B E A D G C F', () => {
  assert.deepEqual(accidentalNames(row('D')), ['F♯', 'C♯']);
  assert.deepEqual(accidentalNames(row('E♭')), ['B♭', 'E♭', 'A♭']);
  assert.deepEqual(accidentalNames(row('C♯')), ['F♯', 'C♯', 'G♯', 'D♯', 'A♯', 'E♯', 'B♯']);
  assert.deepEqual(accidentalNames(row('C')), []);
  assert.equal(keySigText(row('E♭')), '3 个降号（B♭ E♭ A♭）');
});

test('音名拼写：降号调不写成升号，重升重降只在极端调出现', () => {
  assert.deepEqual(spellScale(row('E♭')), ['E♭', 'F', 'G', 'A♭', 'B♭', 'C', 'D']);
  assert.deepEqual(spellScale(row('C')), ['C', 'D', 'E', 'F', 'G', 'A', 'B']);
  assert.deepEqual(spellScale(row('F♯')), ['F♯', 'G♯', 'A♯', 'B', 'C♯', 'D♯', 'E♯']);
  assert.deepEqual(spellScale(row('C♯')), ['C♯', 'D♯', 'E♯', 'F♯', 'G♯', 'A♯', 'B♯']);
  assert.deepEqual(spellScale(row('C♭')), ['C♭', 'D♭', 'E♭', 'F♭', 'G♭', 'A♭', 'B♭']);
  assert.deepEqual(spellScale(row('G♭')), ['G♭', 'A♭', 'B♭', 'C♭', 'D♭', 'E♭', 'F']);
});

test('七个音级：唱名 do…si 跟着主音走，钢琴键落在 C4–B4 一个八度内', () => {
  const cells = degreeCells(row('E♭'));
  assert.deepEqual(cells.map((c) => c.solfa), ['do', 're', 'mi', 'fa', 'sol', 'la', 'si']);
  assert.deepEqual(cells.map((c) => c.name), ['E♭', 'F', 'G', 'A♭', 'B♭', 'C', 'D']);
  assert.deepEqual(cells.map((c) => c.midi), [63, 65, 67, 68, 70, 72, 74]);
  assert.equal(cells[0].pc, 3);
});

test('识别：升号看最后一个 + 半音；降号看倒数第二个；1 个降号是特例', () => {
  assert.equal(recognition(row('C')).headline, '没有升降号 → C 大调');
  assert.equal(recognition(row('G')).headline, '1 个升号 → G 大调');
  assert.match(recognition(row('D')).detail, /C♯ → D/);
  assert.equal(recognition(row('F♯')).headline, '6 个升号 → F♯ 大调');
  assert.equal(recognition(row('C♯')).headline, '7 个升号 → C♯ 大调');
  assert.equal(recognition(row('F')).headline, '1 个降号 → F 大调');
  assert.match(recognition(row('F')).detail, /特例/);
  assert.match(recognition(row('E♭')).detail, /（E♭）就是主音/);
  assert.equal(recognition(row('C♭')).headline, '7 个降号 → C♭ 大调');
});

test('等音：C♯ 与 D♭ 是同一个键位、不同调号', () => {
  const cs = row('C♯');
  const db = row('D♭');
  assert.equal(cs.pc, db.pc);
  assert.equal(cs.count, 7);
  assert.equal(db.count, 5);
  assert.equal(cs.minor, 'A♯m');
  assert.equal(db.minor, 'B♭m');
});

test('主音拼写：降号调写降号音名，不拿等音的升号名代替', () => {
  assert.equal(tonicLabel(row('C♭')), 'C♭5');
  assert.equal(tonicLabel(row('G♭')), 'G♭4');
  assert.equal(tonicLabel(row('D♭')), 'D♭4');
  assert.equal(tonicLabel(row('A♭')), 'A♭4');
  assert.equal(tonicLabel(row('E♭')), 'E♭4');
  assert.equal(tonicLabel(row('B♭')), 'B♭4');
  assert.equal(tonicLabel(row('F')), 'F4');
  assert.equal(tonicLabel(row('C♯')), 'C♯4');
  assert.equal(tonicLabel(row('C')), 'C4');
});

test('钢琴批注：七个音级、do 用 root，场景恢复与舞台共用同一份', () => {
  const map = markMapOfRow(row('E♭'));
  assert.equal(Object.keys(map).length, 7);
  assert.deepEqual(map[63], { tone: 'root', dot: true, label: 'do', sub: 'E♭' });
  assert.deepEqual(map[65], { tone: 'tone', dot: true, label: 're', sub: 'F' });
  assert.deepEqual(map[70], { tone: 'tone', dot: true, label: 'sol', sub: 'B♭' });
});
