// MusicXML ⇄ 跟手练习谱 —— 解析与序列化交给 musicxml-io（MIT，专做 MusicXML 解析 / 序列化，
// 往返保真），这里只做「它的 AST → 本项目的练习谱结构」这一层映射。
//
// 为什么用库而不是自己写 XML：MusicXML 是几百个元素的大模式（和弦、休止、forward/backup、
// 多 staff、连音线、装饰音、力度、踏板…），自己写解析器等于在维护一个错误的规范。
// musicxml-io 已经把这些都算好了：iterateEntries 直接给出每个事件的**绝对位置**，
// 连 backup / forward 造成的声部错位都不用自己推。
//
// 换算只有一条：**级数 → 字母 → 调号升降 → MIDI / 线间位置**（与 pages/music-practice/model.ts 同一公式）。
import {
  getAttributesAtMeasure,
  getDivisions,
  getEffectiveStaff,
  getMeasureCount,
  getPartIds,
  getPedalMarkings,
  getTempoMarkings,
  iterateEntries,
  parse,
  serialize,
  type Score,
} from 'musicxml-io';
import type { PracticeEvent, PracticeMeasure, PracticeNote, PracticeScore } from './schemas.js';

const LETTERS = 'CDEFGAB';

/** 调号（五度圈）→ 大调主音 */
const FIFTHS_TONIC: Record<number, string> = {
  '-7': 'Cb', '-6': 'Gb', '-5': 'Db', '-4': 'Ab', '-3': 'Eb', '-2': 'Bb', '-1': 'F',
  0: 'C', 1: 'G', 2: 'D', 3: 'A', 4: 'E', 5: 'B', 6: 'F#', 7: 'C#',
};
/** 降号顺序：B E A D G C F */
const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];
/** 升号顺序：F C G D A E B */
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6];
/** 大调主音 → 五度圈位置 */
const MAJOR_FIFTHS: Record<string, number> = {
  C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': 7,
  F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6, Cb: -7,
};
const DYNAMIC_RE = /^(ppp|pp|p|mp|mf|f|ff|fff|sf|sfz|fp)$/i;

function keyLetterIndex(key: string): number {
  const i = LETTERS.indexOf(key.trim()[0]?.toUpperCase() ?? 'C');
  return i < 0 ? 0 : i;
}

/** 音名 + 八度 → diatonic 位置（28 = C4） */
function diaOf(step: string, octave: number): number {
  return 28 + 7 * (octave - 4) + LETTERS.indexOf(step);
}

/** diatonic 位置 → 简谱级数（1 = 主音字母起算）+ 相对八度层 */
function degOf(dia: number, keyLetter: number): { degree: number; octave: number } {
  const rel = dia - (28 + keyLetter);
  const degree = (((rel % 7) + 7) % 7) + 1;
  const octave = Math.floor((rel - (degree - 1)) / 7);
  return { degree, octave };
}

/** 简谱级数 + 八度层 → diatonic 位置 */
function diaOfDeg(degree: number, octave: number, keyLetter: number): number {
  return 28 + keyLetter + (degree - 1) + 7 * octave;
}

/** 该字母在当前调号里被升降了几个半音 */
function alterOfLetter(letter: number, fifths: number): number {
  if (fifths < 0) {
    const idx = FLAT_ORDER.indexOf(letter);
    return idx >= 0 && idx < -fifths ? -1 : 0;
  }
  if (fifths > 0) {
    const idx = SHARP_ORDER.indexOf(letter);
    return idx >= 0 && idx < fifths ? 1 : 0;
  }
  return 0;
}

/** 调号 → 练习谱的 key 字符串（大调 / 自然小调） */
export function keyOfFifths(fifths: number, mode?: string): string {
  const major = FIFTHS_TONIC[fifths] ?? 'C';
  if ((mode ?? '').toLowerCase() !== 'minor') return major;
  // 自然小调 = 同调号的大调主音下方小三度：字母往下 2 个（C→Am、Eb→Cm、Ab→Fm）
  const l = LETTERS.indexOf(major[0]!);
  const letter = LETTERS[(l + 7 - 2) % 7]!;
  return `${letter}m`;
}

/** 练习谱的 key 字符串 → 调号五度与主音字母 */
export function fifthsOfKey(key: string): { fifths: number; letter: number } {
  const raw = key.trim();
  const minor = /m$/.test(raw);
  const body = minor ? raw.slice(0, -1) : raw;
  const letter = LETTERS.indexOf(body[0]?.toUpperCase() ?? 'C');
  const majorKey = MAJOR_FIFTHS[body] ?? 0;
  const fifths = minor ? majorKey - 3 : majorKey;
  return { fifths, letter: letter < 0 ? 0 : letter };
}

export type MusicXmlImport = {
  score: PracticeScore;
  warnings: string[];
};

type Ev = { pos: number; notes: PracticeNote[] };

/**
 * MusicXML → 练习谱。
 * 每个事件的位置由 musicxml-io 的 iterateEntries 直接给出（已算好 backup / forward），
 * 这里只按 (小节, staff, 位置) 归组，再映射成练习谱的级数。
 */
export async function musicXmlToScore(
  xml: string,
  opts?: { id?: string; title?: string; source?: string; note?: string },
): Promise<MusicXmlImport> {
  const warnings: string[] = [];
  const doc: Score = await parse(xml);
  const partIds = getPartIds(doc);
  if (!partIds.length) throw new Error('MusicXML 里没有声部（part），不是有效的乐谱');
  const measureCount = getMeasureCount(doc);
  if (!measureCount) throw new Error('MusicXML 里没有小节');

  const attr = getAttributesAtMeasure(doc, { part: 0, measure: 1 });
  const fifths = Number(attr.key?.fifths ?? 0);
  const mode = typeof attr.key?.mode === 'string' ? attr.key.mode : undefined;
  const num = Number(attr.time?.beats ?? 0);
  const den = Number(attr.time?.beatType ?? 0);
  const timeSig: [number, number] | undefined = num && den ? [num, den] : undefined;
  const divisions = getDivisions(doc, { part: 0, measure: 1 }) || 1;
  const staves = Number(attr.staves ?? 1);
  const clefs = (attr.clef ?? []) as Array<{ sign?: string; line?: number; staff?: number }>;
  const grand = staves >= 2 || partIds.length >= 2 || clefs.some((c) => c.sign === 'F');

  const key = keyOfFifths(fifths, mode);
  const keyLetter = keyLetterIndex(key);

  // 速度：musicxml-io 的 tempo 查询优先；它**不保留** measure 级 <sound tempo>，
  // 所以补一条针对性兜底（只取这一个属性，不是自己解析 XML）。
  let bpm: number | undefined;
  const tempos = getTempoMarkings(doc) as Array<{ bpm?: number; tempo?: number; sound?: { tempo?: number | string } }>;
  if (tempos.length) {
    const t = tempos[0]!;
    const v = Number(t.bpm ?? t.tempo ?? t.sound?.tempo ?? 0);
    if (Number.isFinite(v) && v > 0) bpm = Math.round(v);
  }
  if (!bpm) bpm = tempoFromRawXml(xml);

  // 踏板：起始点记成 Ped.
  const pedalStarts = new Set<number>();
  for (const p of getPedalMarkings(doc)) if (p.pedalType === 'start') pedalStarts.add(p.measureIndex);

  /** 小节 → staff → 位置 → 事件 */
  const perMeasure = new Map<number, Map<number, Map<number, Ev>>>();
  const dynamics = new Map<number, string[]>();
  /** 每小节每个 staff 的实际结束位置（用于不完整小节的 beats） */
  const staffEnd = new Map<string, number>();

  const bucket = (mi: number, staff: number): Map<number, Ev> => {
    let m = perMeasure.get(mi);
    if (!m) {
      m = new Map();
      perMeasure.set(mi, m);
    }
    let b = m.get(staff);
    if (!b) {
      b = new Map();
      m.set(staff, b);
    }
    return b;
  };

  const put = (mi: number, staff: number, pos: number, notes: PracticeNote[]) => {
    const b = bucket(mi, staff);
    const cur = b.get(pos);
    if (cur) cur.notes.push(...notes);
    else b.set(pos, { pos, notes: [...notes] });
  };

  for (const item of iterateEntries(doc)) {
    const mi = item.measureIndex;
    const e = item.entry as unknown as Record<string, unknown> & { type: string };
    const pos = Number(item.position ?? 0);

    if (e.type === 'direction') {
      const list = dynamics.get(mi) ?? [];
      const dts = (e.directionTypes ?? []) as Array<{ kind?: string; value?: unknown }>;
      for (const dt of dts) {
        if (dt.kind === 'dynamics' && typeof dt.value === 'string' && DYNAMIC_RE.test(dt.value) && !list.includes(dt.value)) {
          list.push(dt.value);
        }
      }
      dynamics.set(mi, list);
      continue;
    }
    if (e.type === 'backup' || e.type === 'attributes' || e.type === 'barline') continue;

    // forward 只推进时间不发声 → 落一段休止，否则该声部时值会短
    if (e.type === 'forward') {
      const dur = Number(e.duration ?? 0) / divisions;
      const staff = Number(e.staff ?? 1);
      put(mi, staff, pos, [{ degree: 0, len: round3(dur) }]);
      staffEnd.set(`${mi}:${staff}`, Math.max(staffEnd.get(`${mi}:${staff}`) ?? 0, pos + dur * divisions));
      continue;
    }
    if (e.type !== 'note') continue;

    const staff = Number(getEffectiveStaff(e as never, doc.parts[0]!.measures[mi]!) ?? 1);
    const dur = Number(e.duration ?? 0) / divisions;
    const endPos = pos + dur * divisions;
    const k = `${mi}:${staff}`;
    staffEnd.set(k, Math.max(staffEnd.get(k) ?? 0, e.chord ? (staffEnd.get(k) ?? 0) : endPos));

    const pitch = e.pitch as { step?: string; alter?: number; octave?: number } | undefined;
    if (!pitch) {
      // 休止：占时值、不发声（和弦里的休止不单独占有位置）
      if (!e.chord) put(mi, staff, pos, [{ degree: 0, len: round3(dur) }]);
      continue;
    }

    const step = String(pitch.step ?? 'C');
    const alter = Number(pitch.alter ?? 0);
    const octave = Number(pitch.octave ?? 4);
    const { degree, octave: oct } = degOf(diaOf(step, octave), keyLetter);
    const pn: PracticeNote = { degree, len: round3(dur), octave: oct };
    const base = alterOfLetter(LETTERS.indexOf(step), fifths);
    if (alter !== base) pn.accidental = alter > base ? 1 : -1;
    const nots = (e.notations ?? []) as Array<{ type?: string; articulation?: string }>;
    if (nots.some((n) => n.type === 'articulation' && n.articulation === 'accent')) pn.accent = true;
    const ties = (e.ties ?? []) as Array<{ type?: string }>;
    if (ties.some((t) => t.type === 'start')) pn.tie = true;

    put(mi, staff, pos, [pn]);
  }

  // 组装小节
  const perMeasureBeats = timeSig ? num * (4 / den) : 4;
  const measures: PracticeMeasure[] = [];
  for (let mi = 0; mi < measureCount; mi++) {
    const staffMap = perMeasure.get(mi) ?? new Map<number, Map<number, Ev>>();
    const sortedOf = (staff: number): PracticeEvent[] => {
      const b = staffMap.get(staff);
      if (!b) return [];
      return [...b.values()].sort((a, b2) => a.pos - b2.pos).map(toEvent);
    };
    const beatsOf = (staff: number) => (staffEnd.get(`${mi}:${staff}`) ?? 0) / divisions;

    const marks: string[] = [...(dynamics.get(mi) ?? [])];
    if (pedalStarts.has(mi) && !marks.includes('Ped.')) marks.push('Ped.');

    const maxBeats = Math.max(beatsOf(1), beatsOf(2), 0);
    const short = maxBeats > 0 && Math.abs(maxBeats - perMeasureBeats) > 1e-6;

    if (grand) {
      const entry: { R: PracticeEvent[]; L: PracticeEvent[]; beats?: number; marks?: string[] } = {
        R: sortedOf(1),
        L: sortedOf(2),
      };
      if (short) entry.beats = round3(maxBeats);
      if (marks.length) entry.marks = marks;
      measures.push(entry);
    } else {
      const notes = sortedOf(1).length ? sortedOf(1) : sortedOf(2);
      if (short || marks.length) {
        const entry: { notes: PracticeEvent[]; beats?: number; marks?: string[] } = { notes };
        if (short) entry.beats = round3(maxBeats);
        if (marks.length) entry.marks = marks;
        measures.push(entry);
      } else {
        measures.push(notes);
      }
    }
  }

  const title = opts?.title ?? workTitleOf(doc) ?? '未命名练习谱';
  const score: PracticeScore = {
    title: title.slice(0, 60),
    key,
    ...(timeSig ? { timeSig } : {}),
    ...(bpm ? { bpm } : {}),
    clef: grand ? 'grand' : clefs[0]?.sign === 'F' ? 'bass' : 'treble',
    measures,
    ...(opts?.source ? { source: opts.source } : {}),
    ...(opts?.note ? { note: opts.note } : {}),
  };
  if (opts?.id) score.id = opts.id;
  if (grand) {
    score.phrases = Array.from({ length: Math.max(1, Math.ceil(measures.length / 4)) }, (_, i) => ({
      name: `第 ${i + 1} 句`,
      from: i * 4,
      to: Math.min(measures.length, i * 4 + 4),
    }));
  }
  if (!measures.length) warnings.push('MusicXML 里没有解析出任何小节');
  return { score, warnings };
}

function workTitleOf(doc: Score): string | undefined {
  const t = (doc as { metadata?: { workTitle?: string } }).metadata?.workTitle;
  return typeof t === 'string' && t.trim() ? t.trim() : undefined;
}

/**
 * 从原始 XML 里取速度。musicxml-io 会丢掉 measure 级的 `<sound tempo>`，
 * 这里只针对这一个属性兜底：`<sound tempo="130"/>` 或 `<metronome><per-minute>130</per-minute>`。
 */
function tempoFromRawXml(xml: string): number | undefined {
  const m = /<sound\b[^>]*\btempo\s*=\s*"([0-9.]+)"/i.exec(xml);
  if (m) {
    const v = Number(m[1]);
    if (Number.isFinite(v) && v > 0) return Math.round(v);
  }
  const pm = /<per-minute>\s*([0-9.]+)\s*<\/per-minute>/i.exec(xml);
  if (pm) {
    const v = Number(pm[1]);
    if (Number.isFinite(v) && v > 0) return Math.round(v);
  }
  return undefined;
}

function toEvent(e: Ev): PracticeEvent {
  return e.notes.length === 1 ? e.notes[0]! : e.notes.map((n) => ({ ...n }));
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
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

  score.measures.forEach((measure, mi) => {
    const { rEvents, lEvents, marks } = splitMeasure(measure);
    const entries: unknown[] = [];
    // 速度写在首小节：musicxml-io 会丢 measure 级 <sound tempo>，但能序列化 direction 里的 sound
    if (mi === 0 && score.bpm) {
      entries.push({ type: 'direction', placement: 'above', directionTypes: [], sound: { tempo: score.bpm } });
    }
    for (const m of marks) {
      if (/^Ped\./i.test(m)) {
        entries.push({ type: 'direction', placement: 'below', directionTypes: [{ kind: 'pedal', type: 'start', line: true }] });
      } else if (DYNAMIC_RE.test(m)) {
        entries.push({ type: 'direction', placement: 'below', directionTypes: [{ kind: 'dynamics', value: m }] });
      }
    }
    const pushVoice = (events: PracticeEvent[], voice: string, staff: number) => {
      for (const ev of events) {
        const notes = Array.isArray(ev) ? ev : [ev];
        const dur = Math.max(1, Math.round((notes[0]?.len ?? 1) * divisions));
        notes.forEach((n, i) => {
          const entry: Record<string, unknown> = { type: 'note', duration: dur, voice, staff, noteType: noteTypeOf(n.len) };
          if (n.degree === 0) entry.rest = {};
          else entry.pitch = pitchOfNote(n, keyLetter, fifths);
          if (i > 0) entry.chord = true;
          if (n.tie) entry.ties = [{ type: 'start' }];
          entries.push(entry);
        });
      }
    };
    if (grand) {
      pushVoice(rEvents, '1', 1);
      pushVoice(lEvents, '5', 2);
    } else {
      pushVoice(rEvents.length ? rEvents : lEvents, '1', 1);
    }
    // attributes 是**小节级属性**（不是一条 entry）：调号 / 拍号 / 谱号只在首小节声明
    const built: Record<string, unknown> = { number: String(mi + 1), entries };
    if (mi === 0 && templateAttributes) built.attributes = templateAttributes;
    part.measures.push(built as never);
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

function noteTypeOf(len: number | undefined): string {
  const v = len ?? 1;
  if (v >= 4) return 'whole';
  if (v >= 2) return 'half';
  if (v >= 1) return 'quarter';
  if (v >= 0.5) return 'eighth';
  return '16th';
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
