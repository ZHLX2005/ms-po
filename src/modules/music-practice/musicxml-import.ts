// MusicXML → 练习谱（导入）。
//
// 解析交给 musicxml-io（MIT）：它把 backup / forward 算好，直接给出每个事件的绝对位置。
// 这里只做「它的 AST → 本项目练习谱」这一层映射。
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
  type Score,
} from 'musicxml-io';
import type { PracticeEvent, PracticeMeasure, PracticeNote, PracticeScore } from './schemas.js';
import { DYNAMIC_RE, LETTERS, alterOfLetter, degOf, diaOf, keyLetterIndex, keyOfFifths } from './musicxml-common.js';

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
    const nots = (e.notations ?? []) as Array<{
      type?: string;
      articulation?: string;
      tiedType?: string;
      technical?: string;
      fingering?: string;
      text?: string;
    }>;
    if (nots.some((n) => n.type === 'articulation' && n.articulation === 'accent')) pn.accent = true;
    // musicxml-io 把 <fingering>3</fingering> 的文本放在 notation.text（老版本可能放 fingering）
    const tech = nots.find((n) => n.type === 'technical' && n.technical === 'fingering');
    const fingering = tech?.fingering ?? tech?.text;
    if (fingering) {
      const f = Number(fingering);
      if (Number.isFinite(f)) pn.finger = f;
    }
    const lyric = (e.lyrics as Array<{ text?: string }> | undefined)?.find((l) => l.text)?.text;
    if (lyric) pn.lyric = lyric;
    // 延音线：musicxml-io 把 <tie> 放在 note.tie（**对象** {type:'start'}），
    // 把 <tied> 放在 notations 里。读成 ties 数组会一个都读不到——延音线全丢。
    const tieInfos = [e.tie, ...(Array.isArray(e.ties) ? e.ties : [])].filter(
      (t): t is { type?: string } => !!t,
    );
    const tiedTypes = nots.filter((n) => n.type === 'tied').map((n) => n.tiedType);
    if (tieInfos.some((t) => t.type === 'start' || t.type === 'continue') || tiedTypes.includes('start')) {
      pn.tie = true;
    }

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

