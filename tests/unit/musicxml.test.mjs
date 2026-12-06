// MusicXML 原生支持：导入 / 导出 / 往返一致性。
//
// 解析与序列化由 musicxml-io 承担（MIT，专做 MusicXML，往返保真）；
// 这里测的是**我们自己那层映射**：级数换算、和弦归并、休止与 forward、力度与踏板。
import assert from 'node:assert/strict';
import { test } from 'node:test';

const mx = await import('../../src/modules/music-practice/musicxml.ts');
const { musicXmlToScore, scoreToMusicXml, keyOfFifths, fifthsOfKey, ensureTempoInXml } = mx;
const { scoreWarnings } = await import('../../src/modules/music-practice/scores-store.ts');

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <work><work-title>测试谱 &amp; 样本</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>4</divisions>
        <key><fifths>-4</fifths><mode>major</mode></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <staves>2</staves>
        <clef number="1"><sign>G</sign><line>2</line></clef>
        <clef number="2"><sign>F</sign><line>4</line></clef>
      </attributes>
      <direction placement="below"><direction-type><dynamics><mf/></dynamics></direction-type></direction>
      <sound tempo="132"/>
      <note><pitch><step>A</step><alter>-1</alter><octave>4</octave></pitch><duration>8</duration><voice>1</voice><staff>1</staff><type>half</type></note>
      <note><chord/><pitch><step>C</step><octave>5</octave></pitch><duration>8</duration><voice>1</voice><staff>1</staff><type>half</type></note>
      <note><pitch><step>B</step><alter>-1</alter><octave>4</octave></pitch><duration>8</duration><voice>1</voice><staff>1</staff><type>half</type></note>
      <backup><duration>16</duration></backup>
      <note><pitch><step>A</step><alter>-1</alter><octave>3</octave></pitch><duration>8</duration><voice>5</voice><staff>2</staff><type>half</type></note>
      <note><chord/><pitch><step>E</step><alter>-1</alter><octave>4</octave></pitch><duration>8</duration><voice>5</voice><staff>2</staff><type>half</type></note>
      <note><rest/><duration>4</duration><voice>5</voice><staff>2</staff><type>quarter</type></note>
      <forward><duration>4</duration><voice>5</voice><staff>2</staff></forward>
    </measure>
  </part>
</score-partwise>`;

test('调号 ⇄ 主音互转', () => {
  assert.equal(keyOfFifths(-4, 'major'), 'Ab');
  assert.equal(keyOfFifths(-3, 'major'), 'Eb');
  assert.equal(keyOfFifths(0, 'major'), 'C');
  assert.equal(keyOfFifths(3, 'major'), 'A');
  assert.equal(keyOfFifths(0, 'minor'), 'Am');
  assert.equal(keyOfFifths(-3, 'minor'), 'Cm');
  assert.equal(fifthsOfKey('Ab').fifths, -4);
  assert.equal(fifthsOfKey('Eb').fifths, -3);
  assert.equal(fifthsOfKey('C').fifths, 0);
  assert.equal(fifthsOfKey('Am').fifths, 0, 'A 小调没有升降号');
  assert.equal(fifthsOfKey('Cm').fifths, -3, 'C 小调三个降号');
});

test('MusicXML → 练习谱：调号 / 拍号 / 速度 / 大谱表 / 力度', async () => {
  const { score } = await musicXmlToScore(SAMPLE, { id: 'sample' });
  assert.equal(score.id, 'sample');
  assert.equal(score.key, 'Ab');
  assert.deepEqual(score.timeSig, [4, 4]);
  assert.equal(score.bpm, 132, 'measure 级 <sound tempo> 也能读到（库会丢，走兜底）');
  assert.equal(score.clef, 'grand');
  assert.equal(score.measures.length, 1);
  assert.ok((score.measures[0].marks ?? []).includes('mf'));
});

test('MusicXML → 练习谱：和弦归并、休止与 forward 都占时值', async () => {
  const { score } = await musicXmlToScore(SAMPLE, { id: 'sample' });
  const m1 = score.measures[0];
  assert.equal(m1.R.length, 2, '右手两个事件（各自是和弦）');
  // 第一个右手事件 = Ab4 + C5 → 级数 1 八度 0 / 级数 3 八度 0
  const e0 = Array.isArray(m1.R[0]) ? m1.R[0] : [m1.R[0]];
  assert.deepEqual(e0.map((n) => [n.degree, n.octave]), [[1, 0], [3, 0]]);
  // 左手第一个 = Ab3 + Eb4：八度 0 从主音 A♭4 起算，E♭4 落在下一层
  const l0 = Array.isArray(m1.L[0]) ? m1.L[0] : [m1.L[0]];
  assert.deepEqual(l0.map((n) => [n.degree, n.octave]), [[1, -1], [5, -1]]);
  // 左手：一个和弦 + 一个休止 + forward 落成的休止 = 3 个事件
  assert.equal(m1.L.length, 3, '左手 3 个事件');
  const restLens = m1.L.slice(1).map((e) => (Array.isArray(e) ? e[0].len : e.len));
  assert.deepEqual(restLens, [1, 1], '休止 1 拍 + forward 1 拍');
  // 每小节合计 4 拍
  const rBeats = m1.R.reduce((s, e) => s + (Array.isArray(e) ? e[0].len : e.len), 0);
  assert.equal(rBeats, 4);
});

test('练习谱 → MusicXML：结构合法可被自己读回', async () => {
  const { score } = await musicXmlToScore(SAMPLE, { id: 'sample' });
  const xml = await scoreToMusicXml(score);
  assert.ok(xml.includes('<score-partwise'), '是 partwise');
  assert.ok(xml.includes('<fifths>-4</fifths>'), '调号 A♭');
  assert.ok(xml.includes('<beats>4</beats>'), '拍号');
  assert.ok(xml.includes('<staves>2</staves>'), '大谱表');
  assert.ok(xml.includes('F</sign>') || xml.includes('<sign>F</sign>'), '低音谱号');
  assert.ok(xml.includes('<chord'), '和弦用 chord 表达');
  assert.ok(xml.includes('<rest'), '休止用 rest 表达');
  assert.ok(/tempo="132"/.test(xml), '速度写回 MusicXML');
  // 能被 musicxml-io 重新解析
  const back = await musicXmlToScore(xml, { id: 'sample2' });
  assert.equal(back.score.key, 'Ab');
  assert.equal(back.score.bpm, 132, '速度往返不丢');
  assert.equal(back.score.measures.length, 1);
});

const noteList = (score) =>
  score.measures
    .flatMap((m) => (Array.isArray(m) ? m : 'notes' in m ? m.notes : [...m.R, ...m.L]))
    .flatMap((e) => (Array.isArray(e) ? e : [e]));

test('延音线能导入——musicxml-io 填的是 note.tie 对象，不是 ties 数组', async () => {
  const withTie = SAMPLE.replace(
    '<note><pitch><step>B</step><alter>-1</alter><octave>4</octave></pitch><duration>8</duration><voice>1</voice><staff>1</staff><type>half</type></note>',
    '<note><pitch><step>B</step><alter>-1</alter><octave>4</octave></pitch><duration>8</duration><voice>1</voice><staff>1</staff><type>half</type><tie type="start"/><notations><tied type="start"/></notations></note>',
  );
  const { score } = await musicXmlToScore(withTie, { id: 'tie' });
  assert.equal(noteList(score).filter((n) => n.tie).length, 1, 'tie 被带进练习谱');
});

test('延音线导出：成对的 start / stop + <tied>；找不到后继的悬空 tie 不写', async () => {
  const score = {
    title: 'tie',
    key: 'C',
    timeSig: [4, 4],
    bpm: 90,
    clef: 'treble',
    measures: [[{ degree: 3, len: 1, tie: true }, { degree: 3, len: 1 }, { degree: 3, len: 2, tie: true }]],
  };
  const xml = await scoreToMusicXml(score);
  assert.equal((xml.match(/<tie type="start"\/>/g) ?? []).length, 1, '一个 start');
  assert.equal((xml.match(/<tie type="stop"\/>/g) ?? []).length, 1, '一个 stop');
  assert.match(xml, /<tied type="start"/);
  assert.match(xml, /<tied type="stop"/);

  const { score: back } = await musicXmlToScore(xml, { id: 'tie2' });
  assert.equal(noteList(back).filter((n) => n.tie).length, 1, '往返后只有真正成对的 tie 保留');
});

test('延音线跨小节也能配对（不能只在小节内找 stop）', async () => {
  const score = {
    title: 'tie-across',
    key: 'C',
    timeSig: [4, 4],
    bpm: 90,
    clef: 'treble',
    measures: [[{ degree: 3, len: 4, tie: true }], [{ degree: 3, len: 4 }]],
  };
  const xml = await scoreToMusicXml(score);
  assert.equal((xml.match(/<tie type="start"\/>/g) ?? []).length, 1);
  assert.equal((xml.match(/<tie type="stop"\/>/g) ?? []).length, 1);
  const { score: back } = await musicXmlToScore(xml, { id: 'tie3' });
  assert.equal(noteList(back).filter((n) => n.tie).length, 1);
});

test('附点与重音导出：<dot/> 与 <accent/> 都要写，外部软件才读得对', async () => {
  const score = {
    title: 'dots',
    key: 'C',
    timeSig: [4, 4],
    bpm: 90,
    clef: 'treble',
    measures: [[{ degree: 3, len: 1.5 }, { degree: 4, len: 0.5, accent: true }, { degree: 5, len: 1 }, { degree: 6, len: 1 }]],
  };
  const xml = await scoreToMusicXml(score);
  assert.match(xml, /<type>quarter<\/type>\s*<dot\/>/, '附点四分音符要同时写 type 与 dot');
  assert.match(xml, /<accent\/>/, '重音写进 articulations');
  const { score: back } = await musicXmlToScore(xml, { id: 'dots2' });
  const notes = noteList(back);
  assert.equal(notes[0].len, 1.5, '附点时值往返一致');
  assert.equal(notes[1].accent, true, '重音往返一致');
});

test('大谱表导出必须带 <backup>：低音声部不能排到高音声部之后', async () => {
  const score = {
    title: 'grand',
    key: 'C',
    timeSig: [4, 4],
    bpm: 90,
    clef: 'grand',
    measures: [{ R: [{ degree: 3, len: 1 }, { degree: 3, len: 1 }, { degree: 3, len: 1 }, { degree: 3, len: 1 }], L: [{ degree: 1, len: 2 }, { degree: 1, len: 2 }] }],
  };
  const xml = await scoreToMusicXml(score);
  assert.match(xml, /<backup>/, '大谱表要有 backup');
  const { score: back } = await musicXmlToScore(xml, { id: 'grand2' });
  assert.deepEqual(scoreWarnings(back), [], '往返后不应出现小节时值错误');
  assert.equal(back.measures[0].beats, undefined, '完整小节不该被标成双倍长度');
});

test('指法与歌词也能往返：<fingering> 与 <lyric>', async () => {
  const score = {
    title: 'finger',
    key: 'C',
    timeSig: [4, 4],
    bpm: 90,
    clef: 'treble',
    measures: [[{ degree: 3, len: 1, finger: 3, lyric: 'la' }, { degree: 4, len: 1 }, { degree: 5, len: 1 }, { degree: 6, len: 1 }]],
  };
  const xml = await scoreToMusicXml(score);
  assert.match(xml, /<fingering>3<\/fingering>/);
  assert.match(xml, /<lyric>\s*<text>la<\/text>/);
  const { score: back } = await musicXmlToScore(xml, { id: 'finger2' });
  const n = noteList(back)[0];
  assert.equal(n.finger, 3, '指法往返一致');
  assert.equal(n.lyric, 'la', '歌词往返一致');
});

test('四首内置谱全部能 MusicXML 往返（音高 / 时值 / 临时记号 / tie / accent / 指法 / 歌词）', async () => {
  const { PRACTICE_SCORE_DEFAULTS } = await import('../../src/modules/music-practice/scores-default.ts');
  const sig = (n) =>
    `${n.degree}/${n.octave ?? 0}/${n.len}/${n.accidental ?? 0}/${n.tie ? 'T' : ''}/${n.accent ? 'A' : ''}/f${n.finger ?? ''}/l${n.lyric ?? ''}`;
  for (const original of PRACTICE_SCORE_DEFAULTS) {
    const xml = await scoreToMusicXml(original);
    const { score: back } = await musicXmlToScore(xml, { id: original.id });
    const a = original.measures.flatMap((m) => (Array.isArray(m) ? m : 'notes' in m ? m.notes : [...m.R, ...m.L]));
    const b = back.measures.flatMap((m) => (Array.isArray(m) ? m : 'notes' in m ? m.notes : [...m.R, ...m.L]));
    assert.deepEqual(
      b.flatMap((e) => (Array.isArray(e) ? e : [e])).map(sig),
      a.flatMap((e) => (Array.isArray(e) ? e : [e])).map(sig),
      original.id,
    );
    assert.equal(back.bpm ?? 90, original.bpm ?? 90, `${original.id} 速度`);
    assert.deepEqual(scoreWarnings(back), [], `${original.id} 往返后语义体检`);
  }
});

test('往返：练习谱 → MusicXML → 练习谱，音高与时值完全一致', async () => {
  const { score } = await musicXmlToScore(SAMPLE, { id: 'sample' });
  const back = await musicXmlToScore(await scoreToMusicXml(score), { id: 'sample2' });
  const flat = (s) =>
    s.measures.flatMap((m) => {
      const evs = Array.isArray(m) ? m : 'notes' in m ? m.notes : [...m.R, ...m.L];
      return evs.flatMap((e) => (Array.isArray(e) ? e : [e])).map((n) => `${n.degree}/${n.octave ?? 0}/${n.len}`);
    });
  assert.deepEqual(flat(back.score), flat(score));
});

test('导出补速度：识谱产物没有 tempo 时，按谱库的 bpm 补一条，别让往返丢速度', async () => {
  // 识谱产物常常只有音符没有速度——速度是识谱之后手工补进谱库的
  const noTempo = SAMPLE.replace('<sound tempo="132"/>\n      ', '');
  assert.ok(!/tempo=/.test(noTempo), '样本先确认没有速度标记');

  const patched = ensureTempoInXml(noTempo, 62);
  assert.ok(/<sound tempo="62"\/>/.test(patched), '补出 speed 标记');
  assert.ok(/<per-minute>62<\/per-minute>/.test(patched), '同时补出拍号速度（MuseScore 里能看到 ♩=62）');
  assert.ok(patched.indexOf('<attributes>') < patched.indexOf('<sound tempo="62"'), '速度标记在 attributes 之后');

  // 补过之后能被自己读回来，且速度对得上
  const { score } = await musicXmlToScore(patched, { id: 'tempo' });
  assert.equal(score.bpm, 62, '往返不丢速度');
  assert.equal(score.measures.length, 1);
  assert.equal(score.key, 'Ab', '补速度不动别的内容');
});

test('导出补速度：已经有速度标记的原始文件一个字都不改', () => {
  assert.equal(ensureTempoInXml(SAMPLE, 62), SAMPLE, '原样保留原文件');
  assert.equal(ensureTempoInXml(SAMPLE, undefined), SAMPLE, '没有 bpm 就不动');
  assert.equal(ensureTempoInXml(SAMPLE, 0), SAMPLE, 'bpm 非法就不动');
});
