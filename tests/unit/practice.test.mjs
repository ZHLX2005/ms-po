// 跟手练习的纯模型单测：简谱级数 → 调号 → 音高 / 五线谱位置，以及时间轴与位置读数。
// 这层算错了谱面会「看起来能画」但音全错，所以单独钉住。
import assert from 'node:assert/strict';
import { test } from 'node:test';

const m = await import('../../src/web/frontend/pages/music-practice/model.ts');
const { parseKey, keyAccOfLetter, pitchOf, valueOfLen, buildTimeline, eventIndexAt, positionOf, targetMidis } = m;

const prof = await import('../../src/web/frontend/pages/music-practice/profile.ts');
const { describeScore, formatDuration } = prof;

test('调名解析：C 无调号，G 一个升，F / Bb 降号，Am 与关系大调共用调号', () => {
  assert.equal(parseKey('C').keySig, undefined);
  assert.deepEqual(parseKey('G').keySig, { type: 'sharp', count: 1 });
  assert.deepEqual(parseKey('F').keySig, { type: 'flat', count: 1 });
  assert.deepEqual(parseKey('Bb').keySig, { type: 'flat', count: 2 });
  assert.deepEqual(parseKey('Eb').keySig, { type: 'flat', count: 3 });
  assert.equal(parseKey('Am').minor, true);
  assert.equal(parseKey('Am').keySig, undefined);
  assert.deepEqual(parseKey('F#m').keySig, { type: 'sharp', count: 3 });
  assert.equal(parseKey('C').tonicPc, 0);
  assert.equal(parseKey('Bb').tonicPc, 10);
  assert.throws(() => parseKey('H'), /无法解析调号/);
});

test('调号覆盖哪些字母：G 大调升 F，F 大调降 B', () => {
  const g = parseKey('G').keySig;
  const f = parseKey('F').keySig;
  assert.equal(keyAccOfLetter(3, g), 1); // F
  assert.equal(keyAccOfLetter(0, g), 0); // C
  assert.equal(keyAccOfLetter(6, f), -1); // B
  assert.equal(keyAccOfLetter(3, f), 0); // F
});

test('级数 → 音高与线间：C 大调 3 = E4（高音谱表底线），5 = G4（二线）', () => {
  const c = parseKey('C');
  const e = pitchOf({ degree: 3, len: 1 }, c, 'treble', 'R');
  assert.equal(e.midi, 64);
  assert.equal(e.step, 0);
  assert.equal(e.accidental, undefined);
  const g = pitchOf({ degree: 5, len: 1 }, c, 'treble', 'R');
  assert.equal(g.midi, 67);
  assert.equal(g.step, 2);
});

test('调号里的升降不写临时记号：G 大调 7 = F♯5，F 大调 4 = B♭4', () => {
  const fSharp = pitchOf({ degree: 7, len: 1 }, parseKey('G'), 'treble', 'R');
  assert.equal(fSharp.midi, 78);
  assert.equal(fSharp.step, 8);
  assert.equal(fSharp.accidental, undefined);

  const bFlat = pitchOf({ degree: 4, len: 1 }, parseKey('F'), 'treble', 'R');
  assert.equal(bFlat.midi, 70);
  assert.equal(bFlat.step, 4);
  assert.equal(bFlat.accidental, undefined);
});

test('调外音写临时记号：C 大调 4 升 = F♯；G 大调 7 降 = 还原 F', () => {
  const sharp = pitchOf({ degree: 4, len: 1, accidental: 1 }, parseKey('C'), 'treble', 'R');
  assert.equal(sharp.midi, 66);
  assert.equal(sharp.step, 1);
  assert.equal(sharp.accidental, '♯');

  const natural = pitchOf({ degree: 7, len: 1, accidental: -1 }, parseKey('G'), 'treble', 'R');
  assert.equal(natural.midi, 77);
  assert.equal(natural.accidental, '♮');
});

test('八度加点：C 大调高八度 1 = C5（三间），低音谱表 1 = C4（上加一线）', () => {
  const high = pitchOf({ degree: 1, len: 1, octave: 1 }, parseKey('C'), 'treble', 'R');
  assert.equal(high.midi, 72);
  assert.equal(high.step, 5);
  const bass = pitchOf({ degree: 1, len: 1 }, parseKey('C'), 'bass', 'L');
  assert.equal(bass.midi, 60);
  assert.equal(bass.step, 10);
});

test('时值 → 谱面写法：附点、十六分都要认得', () => {
  assert.deepEqual(valueOfLen(1), { value: 'quarter', dotted: false });
  assert.deepEqual(valueOfLen(1.5), { value: 'quarter', dotted: true });
  assert.deepEqual(valueOfLen(0.5), { value: 'eighth', dotted: false });
  assert.deepEqual(valueOfLen(0.25), { value: 'sixteenth', dotted: false });
  assert.deepEqual(valueOfLen(2), { value: 'half', dotted: false });
  assert.deepEqual(valueOfLen(3), { value: 'half', dotted: true });
  assert.deepEqual(valueOfLen(4), { value: 'whole', dotted: false });
});

const score = {
  id: 't',
  title: '测试谱',
  key: 'C',
  timeSig: [4, 4],
  bpm: 90,
  measures: [
    [{ degree: 1, len: 1, finger: 1 }, { degree: 2, len: 1 }, { degree: 3, len: 2 }],
    [{ degree: 0, len: 2 }, { degree: 5, len: 2 }],
  ],
};

test('时间轴：小节起点、事件绝对拍、休止、和弦与分句', () => {
  const tl = buildTimeline(score);
  assert.equal(tl.totalBeats, 8);
  assert.equal(tl.measures.length, 2);
  assert.equal(tl.measures[1].start, 4);
  assert.equal(tl.events.length, 5);
  assert.equal(tl.events[3].rest, true);
  assert.equal(tl.events[3].beat, 4);
  assert.equal(tl.events[4].beat, 6);
  // 缺省每 2 小节一句
  assert.equal(tl.phrases.length, 1);
  assert.equal(tl.phrases[0].name, '第 1 句');
  assert.deepEqual([tl.phrases[0].start, tl.phrases[0].end], [0, 8]);
  // 事件内 / 下一个事件 / 末尾的位置查询
  assert.equal(eventIndexAt(tl, 0), 0);
  assert.equal(eventIndexAt(tl, 3.5), 2);
  assert.equal(eventIndexAt(tl, 4.5), 3);
  assert.equal(eventIndexAt(tl, 7.9), 4);
  assert.deepEqual(positionOf(tl, 5), { measure: 1, beatInMeasure: 2, phrase: 0, event: 3 });
  assert.deepEqual(targetMidis(tl.events[0]), [60]);
  assert.deepEqual(targetMidis(tl.events[3]), []);
});

test('延音线：后半段不重新击键，时值累到起点上（A—B—C 也走整条链）', () => {
  const tl = buildTimeline({
    ...score,
    timeSig: [4, 4],
    measures: [
      [
        { degree: 1, len: 1, tie: true },
        { degree: 1, len: 1, tie: true },
        { degree: 1, len: 1 },
        { degree: 5, len: 1 },
      ],
    ],
  });
  const [a, b, c, d] = tl.events;
  // A 连到 B、B 又连到 C：A 一共响 3 拍，B / C 都不再击键
  assert.equal(a.pitches[0].tiedLen, 3);
  assert.equal(b.pitches[0].held, true);
  assert.equal(c.pitches[0].held, true);
  // 跟手判定只认真的有击键的音
  assert.deepEqual(targetMidis(b), []);
  assert.deepEqual(targetMidis(c), []);
  // 没写 tie 的音不受影响
  assert.equal(d.pitches[0].tiedLen, undefined);
  assert.deepEqual(targetMidis(d), [67]);
});

test('延音线只在同一只手内接：左手同音高不会被右手连走', () => {
  const tl = buildTimeline({
    ...score,
    clef: 'grand',
    timeSig: [4, 4],
    measures: [
      {
        R: [{ degree: 1, len: 2, tie: true }, { degree: 5, len: 2 }],
        L: [
          { degree: 1, octave: -1, len: 2 },
          { degree: 1, octave: -1, len: 2 },
        ],
      },
    ],
  });
  const held = tl.events.flatMap((e) => e.pitches.filter((p) => p.held));
  assert.equal(held.length, 0);
});
test('显式分句按小节区间落成拍区间；和弦时值取第一个音', () => {
  const tl = buildTimeline({
    ...score,
    timeSig: [2, 4],
    phrases: [
      { name: 'A', from: 0, to: 1 },
      { name: 'B', from: 1, to: 2 },
    ],
    measures: [
      [[{ degree: 1, len: 2 }, { degree: 3, len: 2 }]],
      [{ degree: 5, len: 2 }],
    ],
  });
  assert.equal(tl.totalBeats, 4);
  assert.equal(tl.events.length, 2);
  assert.equal(tl.events[0].pitches.length, 2);
  assert.deepEqual(targetMidis(tl.events[0]), [60, 64]);
  assert.deepEqual([tl.phrases[0].start, tl.phrases[0].end], [0, 2]);
  assert.deepEqual([tl.phrases[1].start, tl.phrases[1].end], [2, 4]);
});

test('小节没写满时仍按拍号占满（要短小节就声明 beats）', () => {
  const tl = buildTimeline({ ...score, measures: [[{ degree: 1, len: 2 }]] });
  assert.equal(tl.totalBeats, 4);
  const short = buildTimeline({ ...score, measures: [{ notes: [{ degree: 1, len: 2 }], beats: 2 }] });
  assert.equal(short.totalBeats, 2);
});

// ---------- 谱面档案（profile）：标准信息必须是算出来的 ----------

const grand = {
  id: 'g',
  title: '双手谱',
  key: 'Eb',
  timeSig: [4, 4],
  bpm: 76,
  clef: 'grand',
  measures: [
    { R: [{ degree: 3, len: 1, finger: 1 }], L: [{ degree: 1, len: 2 }], marks: ['mf'] },
    { R: [{ degree: 5, len: 1, accent: true }], L: [{ degree: 1, len: 2 }], marks: ['Ped.'] },
  ],
};

const pick = (facts, label) => facts.find((f) => f.label === label);

test('档案：基础信息一行，标准信息逐条列出', () => {
  const p = describeScore(buildTimeline(grand));
  assert.deepEqual(p.basics, ['1 = Eb', '4/4', '♩ = 76', '大谱表', '2 小节', '4 个音', '双手谱']);
  assert.equal(pick(p.facts, '调号').value, '3 个降号');
  assert.equal(pick(p.facts, '调式').value, '大调');
  assert.equal(pick(p.facts, '每小节').value, '4 拍');
  assert.equal(pick(p.facts, '总时长').value, '0:06');
  assert.equal(pick(p.facts, '节奏点').value, '2 个');
  assert.equal(pick(p.facts, '力度').value, 'mf');
  assert.equal(pick(p.facts, '踏板').value, 'Ped.');
  assert.equal(pick(p.facts, '重音').value, '1 个');
  assert.equal(pick(p.facts, '乐句').value, '1 句');
  assert.equal(pick(p.facts, '时值构成').value, '二分 2 · 四分 2');
  // 双手谱要分左右手报音域
  assert.ok(pick(p.facts, '右手音域'));
  assert.ok(pick(p.facts, '左手音域'));
  // 降调里音域必须写降号，不能写成等音的升号（Eb 大调不能显示成 D#）
  assert.ok(!/[#♯]/.test(pick(p.facts, '右手音域').value + pick(p.facts, '左手音域').value));
  // 没有的东西不占位
  assert.equal(pick(p.facts, '休止'), undefined);
});

test('档案是算出来的：换调号与速度，基础信息跟着变', () => {
  const p1 = describeScore(buildTimeline(grand));
  const p2 = describeScore(buildTimeline({ ...grand, key: 'F#', bpm: 120 }));
  assert.equal(p2.basics[0], '1 = F#');
  assert.equal(p2.basics[2], '♩ = 120');
  assert.equal(pick(p2.facts, '调号').value, '6 个升号');
  assert.notEqual(pick(p1.facts, '总时长').value, pick(p2.facts, '总时长').value);
});

test('单声部谱：声部写成单手，不是双手', () => {
  const p = describeScore(buildTimeline(score));
  assert.ok(p.basics.includes('右手单声部'));
  assert.ok(!p.basics.includes('双手谱'));
  assert.equal(pick(p.facts, '调号').value, '无升降');
});

test('时长格式：分秒，不足一分钟补零', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(6.4), '0:06');
  assert.equal(formatDuration(65), '1:05');
});
