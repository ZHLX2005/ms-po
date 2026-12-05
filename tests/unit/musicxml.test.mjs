// MusicXML 原生支持：导入 / 导出 / 往返一致性。
//
// 解析与序列化由 musicxml-io 承担（MIT，专做 MusicXML，往返保真）；
// 这里测的是**我们自己那层映射**：级数换算、和弦归并、休止与 forward、力度与踏板。
import assert from 'node:assert/strict';
import { test } from 'node:test';

const mx = await import('../../src/modules/music-practice/musicxml.ts');
const { musicXmlToScore, scoreToMusicXml, keyOfFifths, fifthsOfKey } = mx;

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
