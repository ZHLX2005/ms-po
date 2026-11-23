// 乐理数据与纯函数：音名 / 频率 / 音阶 / 和弦 / 音程 / 调号 / 进行 / 节奏型。
// 本文件不碰 DOM、不碰音频，UI 与音频层只消费这里的定义。

export type ScaleDef = {
  id: string;
  name: string;
  en: string;
  intervals: number[];
  degrees: string[];
  family: 'major' | 'minor' | 'mode' | 'pentatonic' | 'other';
  desc: string;
};

export type ChordDef = {
  id: string;
  name: string;
  suffix: string;
  intervals: number[];
  roles: string[];
  group: 'triad' | 'seventh' | 'sus' | 'other';
  desc: string;
};

export type IntervalDef = {
  semis: number;
  name: string;
  short: string;
  ratio: string;
  cents: number;
  color: 'consonant' | 'mild' | 'tense';
  desc: string;
};

export const PC_NAMES_SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] as const;
export const PC_NAMES_FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'] as const;
export const SOLFEGE = ['do', 'di', 're', 'ri', 'mi', 'fa', 'fi', 'sol', 'si', 'la', 'li', 'ti'] as const;

/** MIDI 音高（C4 = 60）→ 频率（A4 = 440Hz，十二平均律）。 */
export function freqOf(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function pcOf(midi: number): number {
  return ((midi % 12) + 12) % 12;
}

export function octaveOf(midi: number): number {
  return Math.floor(midi / 12) - 1;
}

export function noteName(midi: number, preferFlat = false): string {
  const names = preferFlat ? PC_NAMES_FLAT : PC_NAMES_SHARP;
  return `${names[pcOf(midi)]!}${octaveOf(midi)}`;
}

export function pitchClassName(pc: number, preferFlat = false): string {
  return (preferFlat ? PC_NAMES_FLAT : PC_NAMES_SHARP)[((pc % 12) + 12) % 12]!;
}

export function isBlackPc(pc: number): boolean {
  return [1, 3, 6, 8, 10].includes(pc);
}

export function mod12(n: number): number {
  return ((n % 12) + 12) % 12;
}

/** 从根音 PC 取某个八度里的实际 MIDI（根音落在给定八度内）。 */
export function midiAt(pc: number, octave: number): number {
  return (octave + 1) * 12 + mod12(pc);
}

export const SCALES: ScaleDef[] = [
  {
    id: 'major',
    name: '自然大调',
    en: 'Major (Ionian)',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    degrees: ['1', '2', '3', '4', '5', '6', '7'],
    family: 'major',
    desc: '最稳定的七声音阶，大三度 + 纯五度构成明亮色彩；流行、古典的主血管。',
  },
  {
    id: 'naturalMinor',
    name: '自然小调',
    en: 'Natural Minor (Aeolian)',
    intervals: [0, 2, 3, 5, 7, 8, 10],
    degrees: ['1', '2', '♭3', '4', '5', '♭6', '♭7'],
    family: 'minor',
    desc: '大调的「降三、降六、降七」版本，暗色、内敛；关系大调共享调号。',
  },
  {
    id: 'harmonicMinor',
    name: '和声小调',
    en: 'Harmonic Minor',
    intervals: [0, 2, 3, 5, 7, 8, 11],
    degrees: ['1', '2', '♭3', '4', '5', '♭6', '7'],
    family: 'minor',
    desc: '升高第七级制造导音，V 级和弦变成大三元，古典小调收束的标配。',
  },
  {
    id: 'melodicMinor',
    name: '旋律小调',
    en: 'Melodic Minor',
    intervals: [0, 2, 3, 5, 7, 9, 11],
    degrees: ['1', '2', '♭3', '4', '5', '6', '7'],
    family: 'minor',
    desc: '上行升六、七级，下行常还原；爵士里直接当「小调音阶」用。',
  },
  {
    id: 'dorian',
    name: '多利亚',
    en: 'Dorian',
    intervals: [0, 2, 3, 5, 7, 9, 10],
    degrees: ['1', '2', '♭3', '4', '5', '6', '♭7'],
    family: 'mode',
    desc: '小调色彩 + 大六度，最「不忧郁」的小调调式；ii–V 循环常用。',
  },
  {
    id: 'phrygian',
    name: '弗里吉亚',
    en: 'Phrygian',
    intervals: [0, 1, 3, 5, 7, 8, 10],
    degrees: ['1', '♭2', '♭3', '4', '5', '♭6', '♭7'],
    family: 'mode',
    desc: '♭2 贴着主音，西班牙/金属的异域张力。',
  },
  {
    id: 'lydian',
    name: '利底亚',
    en: 'Lydian',
    intervals: [0, 2, 4, 6, 7, 9, 11],
    degrees: ['1', '2', '3', '♯4', '5', '6', '7'],
    family: 'mode',
    desc: '♯4 带来漂浮感，影视配乐里的「光」。',
  },
  {
    id: 'mixolydian',
    name: '混合利底亚',
    en: 'Mixolydian',
    intervals: [0, 2, 4, 5, 7, 9, 10],
    degrees: ['1', '2', '3', '4', '5', '6', '♭7'],
    family: 'mode',
    desc: '大调 + ♭7，布鲁斯与摇滚的属和弦底色。',
  },
  {
    id: 'locrian',
    name: '洛克里亚',
    en: 'Locrian',
    intervals: [0, 1, 3, 5, 6, 8, 10],
    degrees: ['1', '♭2', '♭3', '4', '♭5', '♭6', '♭7'],
    family: 'mode',
    desc: '♭5 让主和弦变成减三，极不稳定的收束。',
  },
  {
    id: 'majorPent',
    name: '大调五声',
    en: 'Major Pentatonic',
    intervals: [0, 2, 4, 7, 9],
    degrees: ['1', '2', '3', '5', '6'],
    family: 'pentatonic',
    desc: '去掉大调的 4、7，怎么弹都不容易「错」，国风/民谣常用。',
  },
  {
    id: 'minorPent',
    name: '小调五声',
    en: 'Minor Pentatonic',
    intervals: [0, 3, 5, 7, 10],
    degrees: ['1', '♭3', '4', '5', '♭7'],
    family: 'pentatonic',
    desc: '摇滚 solo 的骨架，和布鲁斯只差一个 ♭5。',
  },
  {
    id: 'blues',
    name: '布鲁斯',
    en: 'Blues',
    intervals: [0, 3, 5, 6, 7, 10],
    degrees: ['1', '♭3', '4', '♭5', '5', '♭7'],
    family: 'other',
    desc: '小调五声 + ♭5「蓝调音」，冲突感正是味道。',
  },
  {
    id: 'wholeTone',
    name: '全音阶',
    en: 'Whole Tone',
    intervals: [0, 2, 4, 6, 8, 10],
    degrees: ['1', '2', '3', '♯4', '♯5', '♭7'],
    family: 'other',
    desc: '全音程堆叠，方向感被抹平，德彪西式朦胧。',
  },
  {
    id: 'chromatic',
    name: '半音阶',
    en: 'Chromatic',
    intervals: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    degrees: ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'],
    family: 'other',
    desc: '十二个半音全上，练习指序与「每个键都在哪」的地图。',
  },
];

export const CHORDS: ChordDef[] = [
  { id: 'maj', name: '大三和弦', suffix: '', intervals: [0, 4, 7], roles: ['R', '3', '5'], group: 'triad', desc: '根音 + 大三度 + 纯五度，最稳定的明亮色彩。' },
  { id: 'min', name: '小三和弦', suffix: 'm', intervals: [0, 3, 7], roles: ['R', '♭3', '5'], group: 'triad', desc: '小三度替代大三度，暗色但同样稳定。' },
  { id: 'dim', name: '减三和弦', suffix: '°', intervals: [0, 3, 6], roles: ['R', '♭3', '♭5'], group: 'triad', desc: '小三 + 减五，两个小三度叠起来，极不稳定。' },
  { id: 'aug', name: '增三和弦', suffix: '+', intervals: [0, 4, 8], roles: ['R', '3', '♯5'], group: 'triad', desc: '两个大三度叠置，悬浮、无解决方向。' },
  { id: 'sus2', name: '挂二和弦', suffix: 'sus2', intervals: [0, 2, 7], roles: ['R', '2', '5'], group: 'sus', desc: '三度被二度替换，开阔、无明确大小调。' },
  { id: 'sus4', name: '挂四和弦', suffix: 'sus4', intervals: [0, 5, 7], roles: ['R', '4', '5'], group: 'sus', desc: '三度被四度替换，常作为 V 前的悬置。' },
  { id: 'maj7', name: '大七和弦', suffix: 'maj7', intervals: [0, 4, 7, 11], roles: ['R', '3', '5', '7'], group: 'seventh', desc: '在大三和弦上叠大七度，温柔、都市感。' },
  { id: 'min7', name: '小七和弦', suffix: 'm7', intervals: [0, 3, 7, 10], roles: ['R', '♭3', '5', '♭7'], group: 'seventh', desc: 'ii–V–I 里的 ii，爵士最常用的小和弦。' },
  { id: 'dom7', name: '属七和弦', suffix: '7', intervals: [0, 4, 7, 10], roles: ['R', '3', '5', '♭7'], group: 'seventh', desc: '大三 + 小七，三全音张力，强烈指向主和弦。' },
  { id: 'm7b5', name: '半减七和弦', suffix: 'm7♭5', intervals: [0, 3, 6, 10], roles: ['R', '♭3', '♭5', '♭7'], group: 'seventh', desc: '小七降五，大调 vii 与 minor ii–V 的常客。' },
  { id: 'dim7', name: '减七和弦', suffix: '°7', intervals: [0, 3, 6, 9], roles: ['R', '♭3', '♭5', '♭♭7'], group: 'seventh', desc: '等分八度的四声堆叠，转位听起来一样。' },
  { id: 'mMaj7', name: '小大七和弦', suffix: 'mMaj7', intervals: [0, 3, 7, 11], roles: ['R', '♭3', '5', '7'], group: 'seventh', desc: '小三和弦 + 大七度，悬疑片配乐常客。' },
];

export const INTERVALS: IntervalDef[] = [
  { semis: 0, name: '纯一度', short: 'P1', ratio: '1 : 1', cents: 0, color: 'consonant', desc: '同一个音，同度重叠。' },
  { semis: 1, name: '小二度', short: 'm2', ratio: '16 : 15', cents: 112, color: 'tense', desc: '最尖锐的半音碰撞，导音—主音的原型。' },
  { semis: 2, name: '大二度', short: 'M2', ratio: '9 : 8', cents: 204, color: 'mild', desc: '相邻音级，旋律最常见的步进。' },
  { semis: 3, name: '小三度', short: 'm3', ratio: '6 : 5', cents: 316, color: 'consonant', desc: '小三和弦的骨架，暗色。' },
  { semis: 4, name: '大三度', short: 'M3', ratio: '5 : 4', cents: 386, color: 'consonant', desc: '大三和弦的骨架，明亮。' },
  { semis: 5, name: '纯四度', short: 'P4', ratio: '4 : 3', cents: 498, color: 'consonant', desc: '强协和，号角与终止四六和弦。' },
  { semis: 6, name: '增四度 / 减五度', short: 'A4 / d5', ratio: '45 : 32', cents: 590, color: 'tense', desc: '三全音，属七和弦里的张力核心。' },
  { semis: 7, name: '纯五度', short: 'P5', ratio: '3 : 2', cents: 702, color: 'consonant', desc: '仅次于八度的协和，五度圈的基础。' },
  { semis: 8, name: '小六度', short: 'm6', ratio: '8 : 5', cents: 814, color: 'mild', desc: '大三度的转位，柔和的忧伤。' },
  { semis: 9, name: '大六度', short: 'M6', ratio: '5 : 3', cents: 884, color: 'consonant', desc: '小七和弦里的六度音，抒情。' },
  { semis: 10, name: '小七度', short: 'm7', ratio: '9 : 5', cents: 1018, color: 'mild', desc: '属七和弦的七音，需要向下解决。' },
  { semis: 11, name: '大七度', short: 'M7', ratio: '15 : 8', cents: 1088, color: 'tense', desc: '大七和弦的七音，悬在半空。' },
  { semis: 12, name: '纯八度', short: 'P8', ratio: '2 : 1', cents: 1200, color: 'consonant', desc: '频率翻倍，同一个音名的另一个高度。' },
];

export type KeySig = { pc: number; major: string; minor: string; accidentals: string; count: number; type: 'sharp' | 'flat' | 'none'; relativeMinorPc: number };

/** 十二个大调的调号与关系小调（C 起，按五度圈排列）。 */
export const KEYS: KeySig[] = [
  { pc: 0, major: 'C', minor: 'Am', accidentals: '无', count: 0, type: 'none', relativeMinorPc: 9 },
  { pc: 7, major: 'G', minor: 'Em', accidentals: '♯F', count: 1, type: 'sharp', relativeMinorPc: 4 },
  { pc: 2, major: 'D', minor: 'Bm', accidentals: '♯F ♯C', count: 2, type: 'sharp', relativeMinorPc: 11 },
  { pc: 9, major: 'A', minor: 'F♯m', accidentals: '♯F ♯C ♯G', count: 3, type: 'sharp', relativeMinorPc: 6 },
  { pc: 4, major: 'E', minor: 'C♯m', accidentals: '♯F ♯C ♯G ♯D', count: 4, type: 'sharp', relativeMinorPc: 1 },
  { pc: 11, major: 'B', minor: 'G♯m', accidentals: '♯F ♯C ♯G ♯D ♯A', count: 5, type: 'sharp', relativeMinorPc: 8 },
  { pc: 6, major: 'F♯', minor: 'D♯m', accidentals: '6 个♯（F♯C♯G♯D♯A♯E♯）', count: 6, type: 'sharp', relativeMinorPc: 3 },
  { pc: 1, major: 'D♭', minor: 'B♭m', accidentals: '5 个♭（B♭E♭A♭D♭G♭）', count: 5, type: 'flat', relativeMinorPc: 10 },
  { pc: 8, major: 'A♭', minor: 'Fm', accidentals: '4 个♭（B♭E♭A♭D♭）', count: 4, type: 'flat', relativeMinorPc: 5 },
  { pc: 3, major: 'E♭', minor: 'Cm', accidentals: '3 个♭（B♭E♭A♭）', count: 3, type: 'flat', relativeMinorPc: 0 },
  { pc: 10, major: 'B♭', minor: 'Gm', accidentals: '2 个♭（B♭E♭）', count: 2, type: 'flat', relativeMinorPc: 7 },
  { pc: 5, major: 'F', minor: 'Dm', accidentals: '1 个♭（B♭）', count: 1, type: 'flat', relativeMinorPc: 2 },
];

/** 大调各级三和弦（degree 索引 + 罗马数字 + 和弦 id）。 */
export const DIATONIC_TRIADS: { degree: number; roman: string; chordId: string; nameZh: string }[] = [
  { degree: 0, roman: 'I', chordId: 'maj', nameZh: '主和弦' },
  { degree: 1, roman: 'ii', chordId: 'min', nameZh: '上主和弦' },
  { degree: 2, roman: 'iii', chordId: 'min', nameZh: '中音和弦' },
  { degree: 3, roman: 'IV', chordId: 'maj', nameZh: '下属和弦' },
  { degree: 4, roman: 'V', chordId: 'maj', nameZh: '属和弦' },
  { degree: 5, roman: 'vi', chordId: 'min', nameZh: '下中音和弦' },
  { degree: 6, roman: 'vii°', chordId: 'dim', nameZh: '导和弦' },
];

export type ProgressionDef = { id: string; name: string; degrees: number[]; desc: string };

export const PROGRESSIONS: ProgressionDef[] = [
  { id: 'pop', name: 'I–V–vi–IV', degrees: [0, 4, 5, 3], desc: '流行四和弦，华语/欧美口水歌的半壁江山。' },
  { id: 'jazz', name: 'ii–V–I', degrees: [1, 4, 0], desc: '爵士终止式，二五一循环的最小单元。' },
  { id: 'canon', name: 'I–vi–IV–V', degrees: [0, 5, 3, 4], desc: '50 年代进行（doo-wop），卡农也用它。' },
  { id: 'andalusian', name: 'i–♭VII–♭VI–V', degrees: [0, 0, 0, 0], desc: '安达卢西亚终止（此处按自然小调演示：需切到小调音阶听）。' },
  { id: 'blues12', name: '12 小节布鲁斯', degrees: [0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 4], desc: '十二小节骨架，IV/V 的落点决定味道。' },
];

export type RhythmPattern = { id: string; name: string; perBeat: number[]; desc: string; triplet?: boolean };

/** 节奏型：perBeat 是「每一拍内部的 4 个十六分格」，按拍循环。 */
export const RHYTHM_PATTERNS: RhythmPattern[] = [
  { id: 'quarter', name: '四分音符', perBeat: [1, 0, 0, 0], desc: '每拍一击，最稳的骨架。' },
  { id: 'eighth', name: '八分音符', perBeat: [1, 0, 1, 0], desc: '一拍两击，均匀流动。' },
  { id: 'sixteenth', name: '十六分音符', perBeat: [1, 1, 1, 1], desc: '一拍四击，速度感。' },
  { id: 'dotted', name: '附点八分 + 十六', perBeat: [1, 0, 1, 0], desc: '长短交错（切分感来自附点拉长）。' },
  { id: 'sync', name: '切分', perBeat: [0, 1, 0, 1], desc: '反拍重音，放克与拉丁的引擎。' },
  { id: 'clave', name: '3-2  clave', perBeat: [1, 0, 0, 1], desc: '拉丁 clave 的 3-2 变体，跨拍错位。' },
  { id: 'empty', name: '空白（自己录）', perBeat: [0, 0, 0, 0], desc: '清空网格，点琴键或点格子自己编排。' },
];

export function scaleNotes(rootPc: number, scale: ScaleDef): { pc: number; degree: string; semis: number }[] {
  return scale.intervals.map((semis, i) => ({ pc: mod12(rootPc + semis), degree: scale.degrees[i] ?? String(i + 1), semis }));
}

export function chordTones(rootMidi: number, chord: ChordDef, inversion = 0): number[] {
  const notes = chord.intervals.map((i) => rootMidi + i);
  const inv = ((inversion % notes.length) + notes.length) % notes.length;
  const rotated = [...notes.slice(inv), ...notes.slice(0, inv).map((n) => n + 12)];
  return rotated;
}

export function scaleStepFormula(scale: ScaleDef): string {
  const steps: number[] = [];
  for (let i = 1; i < scale.intervals.length; i++) steps.push(scale.intervals[i]! - scale.intervals[i - 1]!);
  steps.push(12 - scale.intervals[scale.intervals.length - 1]! + scale.intervals[0]!);
  return steps.join(' - ');
}

export function intervalBySemis(semis: number): IntervalDef {
  const m = ((semis % 12) + 12) % 12;
  const oct = Math.floor(semis / 12);
  const base = INTERVALS.find((i) => i.semis === m) ?? INTERVALS[0]!;
  if (oct > 0 && m === 0) return { ...base, name: `纯${oct + 1}度`, short: `P${oct + 1}` };
  return base;
}

export function keySigOf(pc: number): KeySig {
  return KEYS.find((k) => k.pc === mod12(pc)) ?? KEYS[0]!;
}

/** 大调音阶在给定音区内的实际 MIDI 列表（含高八度收尾）。 */
export function scaleMidi(rootPc: number, scale: ScaleDef, fromMidi = 48, toMidi = 96): number[] {
  const out: number[] = [];
  for (let m = fromMidi; m <= toMidi; m++) {
    const rel = mod12(m - rootPc);
    if (scale.intervals.includes(rel)) out.push(m);
  }
  return out;
}

export function degreeOfSemis(semis: number, scale: ScaleDef): string {
  const rel = mod12(semis);
  const idx = scale.intervals.indexOf(rel);
  return idx >= 0 ? scale.degrees[idx] ?? '' : '';
}
