// 调号的「一张表」：15 个调号（7 降 → C → 7 升）、七个音级的音名拼写、以及从调号反推主音的识别法。
//
// 这张表同时服务三处：五线谱画不画升 / 降号、钢琴点亮哪七个键、文字解释「为什么是它」。
// 唱名（do re mi…）是音级位置，音名（C D E…）是键的名字；两者在同一个 row 上对齐。

export type KeyType = 'sharp' | 'flat' | 'none';

export type KeyRow = {
  /** 大调主音（音名写法）：E♭ */
  name: string;
  pc: number;
  type: KeyType;
  count: number;
  /** 关系小调：Cm */
  minor: string;
  /** 五度圈位置：-7（C♭）… 0（C）… +7（C♯） */
  order: number;
};

/** 大调音阶相对主音的半音数。 */
export const MAJOR_SEMIS = [0, 2, 4, 5, 7, 9, 11] as const;
/** 首调唱名：do 永远跟着当前调的主音走。 */
export const DEGREE_NAMES = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'] as const;
/** 升号出现的固定顺序。 */
export const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B'] as const;
/** 降号出现的固定顺序（升号的倒序）。 */
export const FLAT_ORDER = ['B', 'E', 'A', 'D', 'G', 'C', 'F'] as const;

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
const NATURAL_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SIGN: Record<number, string> = { [-2]: '𝄫', [-1]: '♭', 0: '', 1: '♯', 2: '𝄪' };

/** 理论上的全部调号：从 7 个降号走到 7 个升号，中间是 C。 */
export const KEY_TABLE: KeyRow[] = [
  { name: 'C♭', pc: 11, type: 'flat', count: 7, minor: 'A♭m', order: -7 },
  { name: 'G♭', pc: 6, type: 'flat', count: 6, minor: 'E♭m', order: -6 },
  { name: 'D♭', pc: 1, type: 'flat', count: 5, minor: 'B♭m', order: -5 },
  { name: 'A♭', pc: 8, type: 'flat', count: 4, minor: 'Fm', order: -4 },
  { name: 'E♭', pc: 3, type: 'flat', count: 3, minor: 'Cm', order: -3 },
  { name: 'B♭', pc: 10, type: 'flat', count: 2, minor: 'Gm', order: -2 },
  { name: 'F', pc: 5, type: 'flat', count: 1, minor: 'Dm', order: -1 },
  { name: 'C', pc: 0, type: 'none', count: 0, minor: 'Am', order: 0 },
  { name: 'G', pc: 7, type: 'sharp', count: 1, minor: 'Em', order: 1 },
  { name: 'D', pc: 2, type: 'sharp', count: 2, minor: 'Bm', order: 2 },
  { name: 'A', pc: 9, type: 'sharp', count: 3, minor: 'F♯m', order: 3 },
  { name: 'E', pc: 4, type: 'sharp', count: 4, minor: 'C♯m', order: 4 },
  { name: 'B', pc: 11, type: 'sharp', count: 5, minor: 'G♯m', order: 5 },
  { name: 'F♯', pc: 6, type: 'sharp', count: 6, minor: 'D♯m', order: 6 },
  { name: 'C♯', pc: 1, type: 'sharp', count: 7, minor: 'A♯m', order: 7 },
];

/** 调号 → 谱面认得的 {type,count}；C 大调没有调号，返回 undefined。 */
export function keySigOf(row: KeyRow): { type: 'sharp' | 'flat'; count: number } | undefined {
  return row.type === 'none' ? undefined : { type: row.type, count: row.count };
}

/** 调号里具体是哪些音在升 / 降，例如 E♭ 大调 → B♭ E♭ A♭。 */
export function accidentalNames(row: KeyRow): string[] {
  if (row.type === 'sharp') return SHARP_ORDER.slice(0, row.count).map((l) => `${l}♯`);
  if (row.type === 'flat') return FLAT_ORDER.slice(0, row.count).map((l) => `${l}♭`);
  return [];
}

/** 七个音级的音名，按调号正确拼写：E♭ 大调是 E♭ F G A♭ B♭ C D，不是 D♯ F G…。 */
export function spellScale(row: KeyRow): string[] {
  const start = LETTERS.indexOf(row.name[0] as (typeof LETTERS)[number]);
  return MAJOR_SEMIS.map((semis, i) => {
    const letter = LETTERS[(start + i) % 7]!;
    const target = (row.pc + semis) % 12;
    let diff = (target - NATURAL_PC[letter]! + 12) % 12;
    if (diff > 6) diff -= 12;
    return `${letter}${SIGN[diff] ?? ''}`;
  });
}

export type DegreeCell = { degree: number; solfa: string; name: string; pc: number; midi: number };

/** 一个调的七个钢琴批注：do 用 root，其余用 tone。舞台与场景恢复共用这一份。 */
export type RowMark = { midi: number; tone: 'root' | 'tone'; dot: true; label: string; sub: string };

export function marksOfRow(row: KeyRow): RowMark[] {
  return degreeCells(row).map((cell) => ({
    midi: cell.midi,
    tone: cell.degree === 1 ? 'root' : 'tone',
    dot: true,
    label: cell.solfa,
    sub: cell.name,
  }));
}

/** 钢琴舞台要的 { midi: mark } 结构；与 RowMark 数据共用同一份生成逻辑。 */
export type RowMarkMap = Record<number, { tone: 'root' | 'tone'; dot: true; label: string; sub: string }>;

export function markMapOfRow(row: KeyRow): RowMarkMap {
  const map: RowMarkMap = {};
  for (const mark of marksOfRow(row)) {
    map[mark.midi] = { tone: mark.tone, dot: mark.dot, label: mark.label, sub: mark.sub };
  }
  return map;
}

/** 一个调号的七个音级：级数 + 唱名 + 音名 + 钢琴键（主音放在 C4–B4 之间，方便对照）。 */
export function degreeCells(row: KeyRow): DegreeCell[] {
  const names = spellScale(row);
  const tonic = 60 + row.pc;
  return names.map((name, i) => ({
    degree: i + 1,
    solfa: DEGREE_NAMES[i]!,
    name,
    pc: (row.pc + MAJOR_SEMIS[i]!) % 12,
    midi: tonic + MAJOR_SEMIS[i]!,
  }));
}

/** 调号主音的**带八度拼写**：C♭ 大调写 C♭5，而不是等音的 B4。 */
export function tonicLabel(row: KeyRow): string {
  const midi = 60 + row.pc;
  const letter = row.name[0] as (typeof LETTERS)[number];
  const natural = NATURAL_PC[letter]!;
  const accidental = row.name.includes('♭') ? -1 : row.name.includes('♯') ? 1 : 0;
  const octave = Math.floor((midi - natural - accidental) / 12) - 1;
  return `${row.name}${octave}`;
}

/** 调号的一句话描述：`3 个降号（B♭ E♭ A♭）` / `没有升降号`。 */
export function keySigText(row: KeyRow): string {
  if (row.type === 'none') return '没有升降号';
  const names = accidentalNames(row).join(' ');
  return `${row.count} 个${row.type === 'sharp' ? '升号' : '降号'}（${names}）`;
}

/** 从调号反推主音：升号看最后一个（+半音），降号看倒数第二个（1 个降号直接是 F）。 */
export function recognition(row: KeyRow): { headline: string; detail: string } {
  if (row.type === 'none') {
    return {
      headline: '没有升降号 → C 大调',
      detail: '七个音全部落在白键上；关系小调是 A 小调，两者共用同一套键。',
    };
  }
  if (row.type === 'sharp') {
    const last = SHARP_ORDER[row.count - 1]!;
    const next = LETTERS[(LETTERS.indexOf(last) + 1) % 7]!;
    const tonic = `${next}${row.count >= 6 ? '♯' : ''}`;
    return {
      headline: `${row.count} 个升号 → ${row.name} 大调`,
      detail: `最后一个升号是 ${last}♯；把它再升高半音（${last}♯ → ${tonic}）就是主音。升号永远按 F C G D A E B 的顺序加。`,
    };
  }
  if (row.count === 1) {
    return {
      headline: '1 个降号 → F 大调',
      detail: '降号调里唯一的特例：只有一个降号（B♭）时，主音就是 F，不用数倒数第二个。',
    };
  }
  const last = FLAT_ORDER[row.count - 1]!;
  const tonic = `${FLAT_ORDER[row.count - 2]!}♭`;
  return {
    headline: `${row.count} 个降号 → ${row.name} 大调`,
    detail: `倒数第二个降号（${tonic}）就是主音；最后一个是 ${last}♭。降号永远按 B E A D G C F 的顺序加。`,
  };
}
