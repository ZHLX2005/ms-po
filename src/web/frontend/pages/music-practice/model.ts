// 跟手练习的纯模型：把「简谱级数 + 调号」的练习谱 JSON 变成时间轴与五线谱坐标。
//
// 这里不碰 DOM / 音频——组件只消费结果，tests/unit/practice.test.mjs 直接测它。
// 关键换算只有一条：**级数 → 字母 → 调号里的升降 → MIDI / 线间位置**。
// 不做「主音 + 半音数」的算术，因为那样算出来的音高对、写法却会错（降 B 会被写到 A 上）。
//
// 双手谱（{ R, L } 两个声部）在这里对齐：两个声部各自累加时值，
// **同一拍上的音合成一个事件**，每个音保留自己的时值——这样右手八分、左手二分才画得对。
import type { PracticeEvent, PracticeMeasure, PracticeNote, PracticeScore } from '../../../../modules/music-practice/schemas.js';
import { CLEF_BOTTOM, diaOf, midiOfDia } from '../../components/theory/staff';
import { noteName } from '../../components/theory/theory';
import type { Accidental, Clef, KeySignature, NoteValue } from '../../components/theory/types';

export type PracticeValue = NoteValue | 'sixteenth';
export type Hand = 'R' | 'L';

export type KeyInfo = {
  raw: string;
  /** 主音字母序号：C=0 … B=6 */
  letter: number;
  /** 主音自身的升降（-1 / 0 / +1） */
  acc: -1 | 0 | 1;
  minor: boolean;
  tonicPc: number;
  keySig?: KeySignature;
};

export type PracticePitch = {
  midi: number;
  /** 在所属谱号里的第几步（0 = 底线，8 = 顶线） */
  step: number;
  clef: Clef;
  accidental?: Accidental;
  finger?: number;
  hand: Hand;
  name: string;
  /** 这个音自己的时值（拍）——双手谱里同一拍的左右手时值可以不同 */
  len: number;
  value: PracticeValue;
  dotted: boolean;
  /** 延音线：连到下一个同音高 */
  tie?: boolean;
  /**
   * 延音线的「后半段」：这个音不重新击键，只是把上一个音的时值接下去。
   * 示范播放 / 跟手判定都跳过它（谱面照常画）。
   */
  held?: boolean;
  /** 从这次击键算起，连到整条延音线结束的总时值（拍）；没有延音线时等于 len */
  tiedLen?: number;
  /** 重音记号 > */
  accent?: boolean;
};

/** 一个事件里「同一只手」的一组音：单音 / 和弦 / 休止。谱面按它画一个符头组。 */
export type PracticeItem = {
  hand: Hand;
  clef: Clef;
  rest: boolean;
  len: number;
  value: PracticeValue;
  dotted: boolean;
  tie?: boolean;
  accent?: boolean;
  pitches: PracticePitch[];
  lyric?: string;
};

export type PracticeEventView = {
  index: number;
  /** 全曲绝对起点（以四分音符为 1 拍） */
  beat: number;
  /** 这一拍到下一个事件之间的长度（取组内最短时值） */
  len: number;
  measure: number;
  beatInMeasure: number;
  /** 组内全是休止 */
  rest: boolean;
  value: PracticeValue;
  dotted: boolean;
  /** 所有发声音符（跟手判对错 / 示范播放 / 下落音符用） */
  pitches: PracticePitch[];
  /** 按手分好的组（谱面渲染用：一个事件在两行谱表里各画各的） */
  items: PracticeItem[];
  hand: Hand;
  lyric?: string;
};

export type PracticeMeasureView = {
  index: number;
  start: number;
  beats: number;
  events: PracticeEventView[];
  /** 小节下方的记号（力度 / 踏板…） */
  marks?: string[];
};

export type PracticePhraseView = {
  index: number;
  name: string;
  /** 小节区间 [from, to) */
  from: number;
  to: number;
  start: number;
  end: number;
};

export type PracticeTimeline = {
  id: string;
  score: PracticeScore;
  title: string;
  key: KeyInfo;
  timeSig: [number, number];
  bpm: number;
  clef: Clef | 'grand';
  beatsPerMeasure: number;
  measures: PracticeMeasureView[];
  events: PracticeEventView[];
  phrases: PracticePhraseView[];
  totalBeats: number;
};

const LETTERS: string[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
/** 十二个大调在五度圈上的位置（正 = 升号数，负 = 降号数）。 */
const MAJOR_FIFTHS = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5];
/** 调号里升降号的字母顺序：升 F C G D A E B，降 B E A D G C F。 */
const SHARP_LETTERS = [3, 0, 4, 1, 5, 2, 6];
const FLAT_LETTERS = [6, 2, 5, 1, 4, 0, 3];

/** 解析调名：C / G / F / Bb / F# / Am / Em …（小写 m = 自然小调）。 */
export function parseKey(raw: string): KeyInfo {
  const m = /^([A-Ga-g])([#♯b♭]?)(m?)$/.exec(raw.trim());
  if (!m) throw new Error(`无法解析调号：${raw}`);
  const letter = LETTERS.indexOf(m[1]!.toUpperCase());
  const acc: -1 | 0 | 1 = m[2] === '#' || m[2] === '♯' ? 1 : m[2] === 'b' || m[2] === '♭' ? -1 : 0;
  const minor = m[3] === 'm';
  const tonicPc = (LETTER_PC[letter]! + acc + 12) % 12;
  // 小调与其关系大调共用调号：关系大调主音比小调主音高小三度。
  const fifths = minor ? MAJOR_FIFTHS[(tonicPc + 3) % 12]! : MAJOR_FIFTHS[tonicPc]!;
  const keySig: KeySignature | undefined =
    fifths > 0 ? { type: 'sharp', count: Math.min(7, fifths) } : fifths < 0 ? { type: 'flat', count: Math.min(7, -fifths) } : undefined;
  return { raw, letter, acc, minor, tonicPc, keySig };
}

/** 某个字母在调号里被升 / 降了几次（-1 / 0 / +1）。 */
export function keyAccOfLetter(letter: number, sig?: KeySignature): -1 | 0 | 1 {
  if (!sig || sig.count <= 0) return 0;
  const order = sig.type === 'sharp' ? SHARP_LETTERS : FLAT_LETTERS;
  const i = order.indexOf(letter);
  return i >= 0 && i < sig.count ? (sig.type === 'sharp' ? 1 : -1) : 0;
}

/** 一个简谱音符 → 音高 + 五线谱位置 + 该不该写临时记号。 */
export function pitchOf(note: PracticeNote, key: KeyInfo, clef: Clef, hand: Hand): PracticePitch {
  const dia = 4 * 7 + key.letter + (note.degree - 1) + 7 * (note.octave ?? 0);
  const letter = ((dia % 7) + 7) % 7;
  const keyAcc = keyAccOfLetter(letter, key.keySig);
  const noteAcc = note.accidental ?? 0;
  const midi = midiOfDia(dia) + keyAcc + noteAcc;
  const step = dia - diaOf(CLEF_BOTTOM[clef]);
  let accidental: Accidental | undefined;
  if (noteAcc !== 0) {
    // 调号已经升 / 降过这个字母，再用相反记号就是还原。
    accidental = keyAcc !== 0 && noteAcc === -keyAcc ? '♮' : noteAcc > 0 ? '♯' : '♭';
  }
  const { value, dotted } = valueOfLen(note.len);
  return {
    midi,
    step,
    clef,
    accidental,
    finger: note.finger,
    hand,
    name: noteName(midi, key.keySig?.type === 'flat'),
    len: note.len,
    value,
    dotted,
    tie: note.tie,
    accent: note.accent,
  };
}

const BASES: { len: number; value: PracticeValue }[] = [
  { len: 4, value: 'whole' },
  { len: 2, value: 'half' },
  { len: 1, value: 'quarter' },
  { len: 0.5, value: 'eighth' },
  { len: 0.25, value: 'sixteenth' },
];

/** 时值（拍）→ 谱面写法：4 全 / 3 附点二分 / 2 二分 / 1.5 附点四分 / 1 四分 / 0.5 八分 / 0.25 十六分。 */
export function valueOfLen(len: number): { value: PracticeValue; dotted: boolean } {
  for (const b of BASES) {
    if (Math.abs(len - b.len) < 1e-6) return { value: b.value, dotted: false };
    if (Math.abs(len - b.len * 1.5) < 1e-6) return { value: b.value, dotted: true };
  }
  const fit = BASES.find((b) => b.len <= len + 1e-6) ?? BASES[BASES.length - 1]!;
  return { value: fit.value, dotted: false };
}

function clefFor(clef: Clef | 'grand', hand: Hand): Clef {
  if (clef !== 'grand') return clef;
  return hand === 'L' ? 'bass' : 'treble';
}

function autoPhrases(count: number): { name: string; from: number; to: number }[] {
  const out: { name: string; from: number; to: number }[] = [];
  for (let i = 0; i < count; i += 2) out.push({ name: `第 ${out.length + 1} 句`, from: i, to: Math.min(i + 2, count) });
  return out;
}

// ---------- 原始 JSON 的小工具（前端不能值导入 modules，所以在这里再写一份） ----------

function eventNotes(ev: PracticeEvent): PracticeNote[] {
  return Array.isArray(ev) ? ev : [ev];
}

function eventLen(ev: PracticeEvent): number {
  return eventNotes(ev)[0]!.len;
}

/** 一小节里的声部：单声部 → [notes]；双手谱 → [R, L]。 */
function voicesOf(measure: PracticeMeasure): { hand: Hand; events: PracticeEvent[] }[] {
  if (Array.isArray(measure)) return [{ hand: 'R', events: measure }];
  if ('notes' in measure) return [{ hand: 'R', events: measure.notes }];
  return [
    { hand: 'R', events: measure.R },
    { hand: 'L', events: measure.L },
  ];
}

function makeItem(notes: PracticeNote[], hand: Hand, key: KeyInfo, clef: Clef | 'grand'): PracticeItem {
  const len = notes[0]!.len;
  const { value, dotted } = valueOfLen(len);
  const c = clefFor(clef, hand);
  const sounding = notes.filter((n) => n.degree > 0);
  return {
    hand,
    clef: c,
    rest: sounding.length === 0,
    len,
    value,
    dotted,
    tie: notes.some((n) => n.tie),
    accent: notes.some((n) => n.accent),
    pitches: sounding.map((n) => pitchOf(n, key, c, hand)),
    lyric: notes[0]!.lyric,
  };
}

/** 练习谱 JSON → 时间轴（事件按绝对拍定位，页面上的所有位置都由它算）。 */
export function buildTimeline(score: PracticeScore): PracticeTimeline {
  const key = parseKey(score.key);
  const timeSig: [number, number] = score.timeSig ?? [4, 4];
  const beatsPerMeasure = timeSig[0] * (4 / timeSig[1]);
  const clef = score.clef ?? 'treble';
  const measures: PracticeMeasureView[] = [];
  const events: PracticeEventView[] = [];
  let cursor = 0;

  score.measures.forEach((raw, mi) => {
    const declared = Array.isArray(raw) ? undefined : raw.beats;
    const marks = Array.isArray(raw) ? undefined : raw.marks;
    const start = cursor;

    // 每个声部各自累加时值，得到「这一小节第几拍开始」
    const placed: { hand: Hand; at: number; ev: PracticeEvent }[] = [];
    let maxEnd = 0;
    for (const v of voicesOf(raw)) {
      let t = 0;
      for (const ev of v.events) {
        placed.push({ hand: v.hand, at: t, ev });
        t += eventLen(ev);
      }
      maxEnd = Math.max(maxEnd, t);
    }

    // 同一拍上的音合成一个事件（左右手同时弹就是一个事件）
    const byBeat = new Map<number, typeof placed>();
    for (const p of placed) {
      const k = Math.round(p.at * 1000) / 1000;
      const list = byBeat.get(k);
      if (list) list.push(p);
      else byBeat.set(k, [p]);
    }

    const mine: PracticeEventView[] = [];
    for (const k of [...byBeat.keys()].sort((a, b) => a - b)) {
      const items: PracticeItem[] = [];
      for (const p of byBeat.get(k)!) {
        const notes = eventNotes(p.ev);
        const base = notes.find((n) => n.hand)?.hand ?? p.hand;
        // 和弦里如果混了左右手，按手拆成两个组（各自画到自己的谱表）
        const groups = new Map<Hand, PracticeNote[]>();
        for (const n of notes) {
          const h = n.hand ?? base;
          const arr = groups.get(h);
          if (arr) arr.push(n);
          else groups.set(h, [n]);
        }
        for (const [hand, ns] of groups) items.push(makeItem(ns, hand, key, clef));
      }
      const pitches = items.flatMap((i) => i.pitches);
      const view: PracticeEventView = {
        index: events.length,
        beat: start + k,
        len: Math.min(...items.map((i) => i.len)),
        measure: mi,
        beatInMeasure: k,
        rest: items.every((i) => i.rest),
        value: items[0]!.value,
        dotted: items[0]!.dotted,
        pitches,
        items,
        hand: items[0]!.hand,
        lyric: items.find((i) => i.lyric)?.lyric,
      };
      events.push(view);
      mine.push(view);
    }

    // 小节按拍号占满（不完整小节用 beats 声明），下一小节从网格上起
    const beats = Math.max(declared ?? beatsPerMeasure, maxEnd);
    measures.push({ index: mi, start, beats, events: mine, marks });
    cursor = start + beats;
  });

  // 延音线成链：从后往前接，A—B—C 三个音会算成「A 响 A+B+C，B / C 不再击键」
  resolveTies(events);

  const count = measures.length;
  const rawPhrases = score.phrases?.length ? score.phrases : autoPhrases(count);
  const phrases: PracticePhraseView[] = rawPhrases.map((p, i) => {
    const from = Math.min(Math.max(p.from, 0), Math.max(0, count - 1));
    const to = Math.min(Math.max(p.to, from + 1), count);
    const last = measures[to - 1]!;
    return { index: i, name: p.name, from, to, start: measures[from]!.start, end: last.start + last.beats };
  });

  const tail = measures[count - 1];
  return {
    id: score.id ?? score.title,
    score,
    title: score.title,
    key,
    timeSig,
    bpm: score.bpm ?? 90,
    clef,
    beatsPerMeasure,
    measures,
    events,
    phrases,
    totalBeats: tail ? tail.start + tail.beats : 0,
  };
}

/** 这个位置属于哪个事件：在事件内返回它，在空隙里返回下一个，末尾返回最后一个。 */
export function eventIndexAt(tl: PracticeTimeline, beat: number): number {
  const { events } = tl;
  if (!events.length) return -1;
  for (let i = 0; i < events.length; i++) {
    const e = events[i]!;
    if (beat < e.beat + e.len - 1e-6) return i;
  }
  return events.length - 1;
}

/** 从某个拍位置往后（含）的第一个事件；末尾返回 events.length。循环回卷时用它定位起点。 */
export function firstEventAtOrAfter(tl: PracticeTimeline, beat: number): number {
  const { events } = tl;
  for (let i = 0; i < events.length; i++) if (events[i]!.beat >= beat - 1e-6) return i;
  return events.length;
}

/** 离某个拍位置最近的事件起点——设 A/B 时把落点吸到音符上，循环才不会从空隙中间开始。 */
export function nearestEventBeat(tl: PracticeTimeline, beat: number): number {
  if (!tl.events.length) return Math.max(0, beat);
  let best = tl.events[0]!.beat;
  let bestD = Math.abs(best - beat);
  for (const e of tl.events) {
    const d = Math.abs(e.beat - beat);
    if (d < bestD) {
      bestD = d;
      best = e.beat;
    }
  }
  return best;
}

export function measureIndexAt(tl: PracticeTimeline, beat: number): number {
  const { measures } = tl;
  for (let i = measures.length - 1; i >= 0; i--) if (beat >= measures[i]!.start - 1e-6) return i;
  return 0;
}

export function phraseIndexAt(tl: PracticeTimeline, beat: number): number {
  const { phrases } = tl;
  for (let i = phrases.length - 1; i >= 0; i--) if (beat >= phrases[i]!.start - 1e-6) return i;
  return 0;
}

/**
 * 一个拍区间的「第几小节」读数：起止落在同一小节时只写一个「第 N 小节」，
 * 跨小节才写「第 N–M 小节」。B 落在下一小节的开头 = 上一个 8 小节的末尾，
 * 所以 end 用 measureIndexAt(b)（0 基索引正好等于末小节的 1 基序号）。
 */
export function measureRangeLabel(tl: PracticeTimeline, a: number, b: number): string {
  const from = measureIndexAt(tl, a) + 1;
  // b 正好落在小节线上：它是「下一小节的开头」，末小节是它的前一小节；
  // b 落在小节内部：末小节就是 b 所在的那一小节。
  const bi = measureIndexAt(tl, b);
  const start = tl.measures[bi]?.start ?? 0;
  const to = Math.abs(b - start) < 1e-6 ? bi : bi + 1;
  return from >= to ? `第 ${from} 小节` : `第 ${from}–${to} 小节`;
}

/** 位置读数：第几小节 / 第几拍 / 第几句 / 第几个音。 */
export function positionOf(tl: PracticeTimeline, beat: number) {
  const mi = measureIndexAt(tl, beat);
  const measure = tl.measures[mi];
  return {
    measure: mi,
    beatInMeasure: measure ? Math.floor(Math.max(0, beat - measure.start) + 1e-6) + 1 : 1,
    phrase: phraseIndexAt(tl, beat),
    event: eventIndexAt(tl, beat),
  };
}

/** 事件在键盘上的目标音（跟手模式判对错、钢琴批注都用它）。延音线的后半段不用再按。 */
export function targetMidis(event: PracticeEventView | undefined): number[] {
  if (!event || event.rest) return [];
  return event.pitches.filter((p) => !p.held).map((p) => p.midi);
}

/**
 * 延音线成链：从后往前扫，把「被连到的那个音」标成 held，并把它的时值累进起点。
 * 从前扫会把 A—B—C 算成两段各自延长，A 的时长走不到 C。
 */
function resolveTies(events: PracticeEventView[]): void {
  for (let i = events.length - 1; i >= 0; i--) {
    for (const p of events[i]!.pitches) {
      if (!p.tie) continue;
      let next: PracticePitch | undefined;
      for (let j = i + 1; j < events.length && !next; j++) {
        next = events[j]!.pitches.find((q) => q.hand === p.hand && q.midi === p.midi);
      }
      if (!next) continue;
      if (!next.held) next.held = true;
      p.tiedLen = p.len + (next.tiedLen ?? next.len);
    }
  }
}

/**
 * 延音线的落点：某个事件里某个音高的下一个同音高（同一只手），没有则返回 null。
 * 谱面用它画弧线；跨行时由调用方决定画到行尾。
 */
export function tieTarget(tl: PracticeTimeline, eventIndex: number, midi: number, hand: Hand): { eventIndex: number } | null {
  for (let i = eventIndex + 1; i < tl.events.length; i++) {
    const e = tl.events[i]!;
    const hit = e.items.some((it) => it.hand === hand && it.pitches.some((p) => p.midi === midi));
    if (hit) return { eventIndex: i };
  }
  return null;
}
