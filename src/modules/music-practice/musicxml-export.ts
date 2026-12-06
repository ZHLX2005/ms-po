// 练习谱 → MusicXML 导出。
//
// 用 musicxml-io 的 AST 构造再交给它的 serialize——输出一定是合法 MusicXML。
// 这一层负责把练习谱的语义补齐成标准写法：<type>+<dot>、成对的 <tie>/<tied>、
// 大谱表的 <backup>、速度与踏板。
import { parse, serialize, type Score } from 'musicxml-io';
import type { PracticeEvent, PracticeMeasure, PracticeNote, PracticeScore } from './schemas.js';
import { DYNAMIC_RE, LETTERS, alterOfLetter, diaOfDeg, fifthsOfKey } from './musicxml-common.js';

/**
 * 保证导出的 XML 里带速度标记。
 *
 * 识谱产物（NoteLens 等）经常只有音符没有 tempo，速度是识谱之后手工补进谱库的；
 * 这时导出若原样吐回原始 XML，速度就没了——「导出 → 再导入」会丢 ♩=，
 * MuseScore 里打开也看不到速度标记。
 *
 * 只在**确实没有速度标记**时补，别的内容一个字都不动（原始文件要保持保真）。
 */
export function ensureTempoInXml(xml: string, bpm: number | undefined): string {
  const v = Math.round(Number(bpm));
  if (!Number.isFinite(v) || v <= 0) return xml;
  if (/<sound\b[^>]*\btempo\s*=/i.test(xml) || /<per-minute>/i.test(xml)) return xml;

  const open = /<measure\b[^>]*>/.exec(xml);
  if (!open) return xml;
  const measureStart = open.index;
  const measureEnd = xml.indexOf('</measure>', measureStart);
  const measure = xml.slice(measureStart, measureEnd > 0 ? measureEnd : undefined);

  // 插在首小节的 <attributes> 之后（MusicXML 要求 attributes 排在所有音符之前）
  const attrs = /<attributes\b[^>]*>[\s\S]*?<\/attributes>/.exec(measure);
  const at = measureStart + (attrs ? attrs.index + attrs[0].length : open[0].length);

  const direction =
    `<direction placement="above"><direction-type><metronome parentheses="no">` +
    `<beat-unit>quarter</beat-unit><per-minute>${v}</per-minute></metronome></direction-type>` +
    `<sound tempo="${v}"/></direction>`;
  return xml.slice(0, at) + direction + xml.slice(at);
}


// ---------------------------------------------------------------- 导出

/**
 * 练习谱 → 标准 MusicXML 4.0。
 * 用 musicxml-io 的 AST 构造再交给它的 serialize —— 输出一定是合法 MusicXML，
 * 不用自己拼字符串，也不会漏掉必填结构。
 */
export async function scoreToMusicXml(score: PracticeScore): Promise<string> {
  const { fifths, letter: keyLetter } = fifthsOfKey(score.key);
  const [num, den] = score.timeSig ?? [4, 4];
  const grand = (score.clef ?? 'treble') === 'grand';
  const divisions = 4;
  const clefXml = grand
    ? '<staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef>'
    : score.clef === 'bass'
      ? '<clef><sign>F</sign><line>4</line></clef>'
      : '<clef><sign>G</sign><line>2</line></clef>';

  // 借一份空骨架拿到合法的 score 结构，再整体重建小节
  const skeleton = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <work><work-title>${escapeXml(score.title)}</work-title></work>
  <part-list><score-part id="P1"><part-name>${escapeXml(score.title)}</part-name></score-part></part-list>
  <part id="P1"><measure number="1"><attributes>
    <divisions>${divisions}</divisions>
    <key><fifths>${fifths}</fifths></key>
    <time><beats>${num}</beats><beat-type>${den}</beat-type></time>
    ${clefXml}
  </attributes>
  <note><rest/><duration>${num * (4 / den) * divisions}</duration><voice>1</voice></note>
  </measure></part>
</score-partwise>`;
  const doc: Score = await parse(skeleton);
  const part = doc.parts[0]!;
  const templateAttributes = part.measures[0]!.attributes;
  part.measures.length = 0;

  // 延音线可能跨小节：先按声部把整首摊平成绝对位置，找出每对 start / stop，
  // 小节内再按「绝对位置 + 音高」查表。只在小节内配对会丢掉跨小节的 tie。
  const beatDivs = (mi: number): number => {
    const m = score.measures[mi];
    const beats = !Array.isArray(m) && m && 'beats' in m && m.beats ? m.beats : num * (4 / den);
    return Math.max(1, Math.round(beats * divisions));
  };
  const startsAt = new Set<string>();
  const stopsAt = new Set<string>();
  for (const hand of ['R', 'L'] as const) {
    const seq: { n: PracticeNote; abs: number; dur: number }[] = [];
    let base = 0;
    score.measures.forEach((measure, mi) => {
      const evs = hand === 'R' ? splitMeasure(measure).rEvents : splitMeasure(measure).lEvents;
      let at = base;
      for (const ev of evs) {
        const ns = Array.isArray(ev) ? ev : [ev];
        const dur = Math.max(1, Math.round((ns[0]?.len ?? 1) * divisions));
        for (const n of ns) seq.push({ n, abs: at, dur });
        at += dur;
      }
      base += beatDivs(mi);
    });
    for (let i = 0; i < seq.length; i++) {
      const { n, abs, dur } = seq[i]!;
      if (!n.tie || n.degree === 0) continue;
      const key = noteKeyOf(n, keyLetter, fifths);
      const target = seq.find((s2, j) => j > i && s2.abs === abs + dur && noteKeyOf(s2.n, keyLetter, fifths) === key);
      if (target) {
        startsAt.add(`${abs}:${key}`);
        stopsAt.add(`${target.abs}:${key}`);
      }
    }
  }

  let measureStart = 0;
  score.measures.forEach((measure, mi) => {
    const { rEvents, lEvents, marks } = splitMeasure(measure);
    const entries: unknown[] = [];
    // 速度写在首小节：musicxml-io 会丢 measure 级 <sound tempo>，但能序列化 direction 里的 sound
    if (mi === 0 && score.bpm) {
      // sound 管播放、metronome 管排版：只写 sound 的话 MuseScore 里看不到 ♩=
      entries.push({
        type: 'direction',
        placement: 'above',
        directionTypes: [{ kind: 'metronome', beatUnit: 'quarter', perMinute: score.bpm }],
        sound: { tempo: score.bpm },
      });
    }
    for (const m of marks) {
      if (/^Ped\./i.test(m)) {
        entries.push({ type: 'direction', placement: 'below', directionTypes: [{ kind: 'pedal', type: 'start', line: true }] });
      } else if (DYNAMIC_RE.test(m)) {
        entries.push({ type: 'direction', placement: 'below', directionTypes: [{ kind: 'dynamics', value: m }] });
      }
    }
    const pushVoice = (events: PracticeEvent[], voice: string, staff: number): number => {
      let at = 0;
      for (const ev of events) {
        const notes = Array.isArray(ev) ? ev : [ev];
        const dur = Math.max(1, Math.round((notes[0]?.len ?? 1) * divisions));
        notes.forEach((n, ni) => {
          const shape = shapeOfNote(n.len);
          const entry: Record<string, unknown> = { type: 'note', duration: dur, voice, staff, noteType: shape.noteType };
          if (shape.dots) entry.dots = shape.dots;
          if (n.degree === 0) entry.rest = {};
          else entry.pitch = pitchOfNote(n, keyLetter, fifths);
          if (ni > 0) entry.chord = true;
          const abs = measureStart + at;
          const key = noteKeyOf(n, keyLetter, fifths);
          const hasStart = n.tie && startsAt.has(`${abs}:${key}`);
          const hasStop = stopsAt.has(`${abs}:${key}`);
          const ties: { type: string }[] = [];
          if (hasStop) ties.push({ type: 'stop' });
          if (hasStart) ties.push({ type: 'start' });
          if (ties.length === 1) entry.tie = ties[0];
          else if (ties.length > 1) entry.ties = ties;
          const notations: Record<string, unknown>[] = [];
          if (hasStop) notations.push({ type: 'tied', tiedType: 'stop' });
          if (hasStart) notations.push({ type: 'tied', tiedType: 'start' });
          if (n.accent) notations.push({ type: 'articulation', articulation: 'accent' });
          if (n.finger) notations.push({ type: 'technical', technical: 'fingering', text: String(n.finger) });
          if (notations.length) entry.notations = notations;
          if (n.lyric) entry.lyrics = [{ text: n.lyric }];
          entries.push(entry);
        });
        at += dur;
      }
      return at;
    };
    if (grand) {
      const rLen = pushVoice(rEvents, '1', 1);
      // MusicXML 的多谱表必须用 <backup> 把时间轴退回小节开头，
      // 否则低音声部会被排到高音声部之后（小节被撑成双倍长度）。
      if (lEvents.length) entries.push({ type: 'backup', duration: rLen });
      const lLen = pushVoice(lEvents, '5', 2);
      // 低音声部比高音短：补 forward 把小节补齐到高音声部的长度
      if (lLen < rLen) entries.push({ type: 'forward', duration: rLen - lLen, voice: '5', staff: 2 });
    } else {
      pushVoice(rEvents.length ? rEvents : lEvents, '1', 1);
    }
    // 踏板在本小节末尾收：只 start 不 stop 的 pedal 线在 MuseScore 里会一直拖到曲尾
    if (marks.some((m) => /^Ped\./i.test(m))) {
      entries.push({ type: 'direction', placement: 'below', directionTypes: [{ kind: 'pedal', type: 'stop', line: true }] });
    }
    // attributes 是**小节级属性**（不是一条 entry）：调号 / 拍号 / 谱号只在首小节声明
    const built: Record<string, unknown> = { number: String(mi + 1), entries };
    if (mi === 0 && templateAttributes) built.attributes = templateAttributes;
    part.measures.push(built as never);
    measureStart += beatDivs(mi);
  });

  return serialize(doc);
}

function pitchOfNote(n: PracticeNote, keyLetter: number, fifths: number): { step: string; octave: number; alter?: number } {
  const dia = diaOfDeg(n.degree, n.octave ?? 0, keyLetter);
  const l = (((dia - 28) % 7) + 7) % 7;
  const oct = Math.floor((dia - 28 - l) / 7) + 4;
  const alter = alterOfLetter(l, fifths) + (n.accidental ?? 0);
  const out: { step: string; octave: number; alter?: number } = { step: LETTERS[l]!, octave: oct };
  if (alter) out.alter = alter;
  return out;
}

const NOTE_SHAPES: { len: number; type: string }[] = [
  { len: 4, type: 'whole' },
  { len: 2, type: 'half' },
  { len: 1, type: 'quarter' },
  { len: 0.5, type: 'eighth' },
  { len: 0.25, type: '16th' },
  { len: 0.125, type: '32nd' },
];

/**
 * 时值 → MusicXML 的 <type> + <dot>。
 * 只写 <type>quarter</type> 而 duration=6（附点四分）的话，外部软件会按四分音符理解，
 * 时值和小节就对不上了；附点必须同时写 <type> 与 <dot/>。
 */
function shapeOfNote(len: number | undefined): { noteType: string; dots?: number } {
  const v = len ?? 1;
  for (const b of NOTE_SHAPES) {
    if (Math.abs(v - b.len * 1.5) < 1e-6) return { noteType: b.type, dots: 1 };
    if (Math.abs(v - b.len) < 1e-6) return { noteType: b.type };
  }
  const fit = NOTE_SHAPES.find((b) => b.len <= v + 1e-6) ?? NOTE_SHAPES[NOTE_SHAPES.length - 1]!;
  return { noteType: fit.type };
}

/** 同音高匹配用：谱面写法（step / alter / octave）一致才算延音线的两端。 */
function noteKeyOf(n: PracticeNote, keyLetter: number, fifths: number): string {
  if (n.degree === 0) return 'rest';
  const p = pitchOfNote(n, keyLetter, fifths);
  return `${p.step}${p.alter ?? 0}${p.octave}`;
}

function splitMeasure(measure: PracticeMeasure): {
  rEvents: PracticeEvent[];
  lEvents: PracticeEvent[];
  marks: string[];
} {
  if (Array.isArray(measure)) return { rEvents: measure, lEvents: [], marks: [] };
  if ('notes' in measure) return { rEvents: measure.notes, lEvents: [], marks: measure.marks ?? [] };
  return { rEvents: measure.R, lEvents: measure.L, marks: measure.marks ?? [] };
}

function escapeXml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
