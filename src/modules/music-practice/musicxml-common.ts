// MusicXML ⇄ 练习谱的共用换算：调号 / 五度圈 / 简谱级数 ↔ 字母 ↔ 线间位置。
// 导入与导出都从这里取同一套公式——两边各写一份迟早会对不上。
export const LETTERS = 'CDEFGAB';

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
export const DYNAMIC_RE = /^(ppp|pp|p|mp|mf|f|ff|fff|sf|sfz|fp)$/i;

export function keyLetterIndex(key: string): number {
  const i = LETTERS.indexOf(key.trim()[0]?.toUpperCase() ?? 'C');
  return i < 0 ? 0 : i;
}

/** 音名 + 八度 → diatonic 位置（28 = C4） */
export function diaOf(step: string, octave: number): number {
  return 28 + 7 * (octave - 4) + LETTERS.indexOf(step);
}

/** diatonic 位置 → 简谱级数（1 = 主音字母起算）+ 相对八度层 */
export function degOf(dia: number, keyLetter: number): { degree: number; octave: number } {
  const rel = dia - (28 + keyLetter);
  const degree = (((rel % 7) + 7) % 7) + 1;
  const octave = Math.floor((rel - (degree - 1)) / 7);
  return { degree, octave };
}

/** 简谱级数 + 八度层 → diatonic 位置 */
export function diaOfDeg(degree: number, octave: number, keyLetter: number): number {
  return 28 + keyLetter + (degree - 1) + 7 * octave;
}

/** 该字母在当前调号里被升降了几个半音 */
export function alterOfLetter(letter: number, fifths: number): number {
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
