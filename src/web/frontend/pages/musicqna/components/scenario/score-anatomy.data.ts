// 谱面解剖的底稿：从《唯一》(G.E.M.) 原谱第 1 页第一系统逐像素抄下来的坐标。
//
// 坐标不是估的：x / 谱位 (sp) 来自 NoteLens 的符号检测（dets_v7），
// sp 以「中间线 = 0」记，谱线间距 4.375 是半格——所以音高、加线、符杠都能算出来，
// 画面和原谱一一对应。谱面上的字（♩=72、p、Ped.）检测器不认，按原图位置手放。
import type { Clef } from '../../../../components/theory/types';
import { midiOfStep } from '../../../../components/theory/staff';

export type SymId = 'grand' | 'clef' | 'key' | 'time' | 'tempo' | 'dyn' | 'accent' | 'beam' | 'tie' | 'pedal' | 'whole';

/** [x, 谱位 sp]；sp = 0 是中间线，+1 上一间，-1 下一间 */
export type NoteTuple = [number, number];

export const PAGE = {
  /** 只裁第一系统：横向留出批注号码的左边距 */
  viewBox: '84 196 992 234',
  trebleTop: 246,
  bassTop: 341,
  /** 一条谱线到相邻谱线的距离 */
  lineGap: 8.75,
  /** 中间线的 y（高音 = 第二线 B4，低音 = 第四线 D3） */
  trebleMid: 246 + 2 * 8.75,
  bassMid: 341 + 2 * 8.5,
  brace: { x: 105, top: 246, bottom: 375 },
  braces: [110, 482, 792, 1068],
  clefX: 118,
  keyX: 149,
  keyStep: 9.4,
  timeX: 208,
  tempo: { x: 194, y: 213 },
  dyn: { x: 228, y: 314 },
  pedalY: 409,
  pedal: [
    { x: 223, end: 465 },
    { x: 502, end: 774 },
    { x: 810, end: 1051 },
  ],
};

const HALF = PAGE.lineGap / 2;

/** 谱位 → 该行谱上的 y（低音谱表线距略窄：8.5 而非 8.75） */
export function yOf(sp: number, clef: 'treble' | 'bass'): number {
  return clef === 'treble' ? PAGE.trebleMid - sp * HALF : PAGE.bassMid - sp * (8.5 / 2);
}

const LETTERS: Record<number, string> = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' };
/** 这段谱的调号：5 个降号，B E A D G 全部降半音 */
const FLAT_LETTERS = new Set(['B', 'E', 'A', 'D', 'G']);

export type Sound = { midi: number; name: string };

/** 谱位 + 谱号 → 实际发的音（调号内的降号已经算进去） */
export function soundOf(sp: number, clef: 'treble' | 'bass'): Sound {
  const natural = midiOfStep(sp + 4, clef as Clef);
  const letter = LETTERS[natural % 12] ?? 'C';
  const octave = Math.floor(natural / 12) - 1;
  const flat = FLAT_LETTERS.has(letter);
  return { midi: flat ? natural - 1 : natural, name: `${letter}${flat ? '♭' : ''}${octave}` };
}

export const RH: NoteTuple[][] = [
  // 第 1 小节
  [
    [227, -7], [242, -5], [258, -7], [274, -5],
    [290, -1], [305, -5], [321, -7], [337, -5],
    [353, -5], [369, -5], [385, -7], [400, -5],
    [416, -1], [432, -5], [448, -7], [463, -5],
  ],
  // 第 2 小节
  [
    [504, -8], [522, -6], [540, -8], [558, -6],
    [576, -3], [594, -6], [612, -8], [630, -6],
    [648, -6], [666, -6], [684, -8], [702, -6],
    [719, -3], [737, -6], [755, -8], [773, -6],
  ],
  // 第 3 小节
  [
    [813, -7], [829, -5], [845, -7], [860, -5],
    [876, -1], [892, -5], [908, -7], [923, -5],
    [939, -5], [955, -5], [971, -7], [987, -5],
    [1002, -1], [1018, -5], [1034, -7], [1049, -5],
  ],
];

/** 左手：每小节两个全音符（八度），sp 同样以中间线为 0 */
export const LH: NoteTuple[][] = [
  [[226, 3], [226, -4]],
  [[503, 0], [503, -7]],
  [[812, 3], [812, -4]],
];

/** 延音线：每小节一处，接在第 2 拍与第 3 拍之间 */
export const TIES: { from: number; to: number }[] = [
  { from: 337, to: 353 },
  { from: 630, to: 648 },
  { from: 923, to: 939 },
];

/** 重音记号 > 的横向中心（原谱 6 处） */
export const ACCENTS = [291, 418, 578, 721, 878, 1005];

export type SymMeta = {
  id: SymId;
  no: string;
  name: string;
  short: string;
  where: string;
  means: string;
  effect: string;
  /** 谱面上的批注号码位置 + 引线指向 */
  badge: [number, number];
  anchor: [number, number];
  demo?: 'accent' | 'dyn' | 'tie';
};

export const SYMBOLS: SymMeta[] = [
  {
    id: 'grand',
    no: '01',
    name: '连谱号',
    short: '两行谱绑成一组：上行右手，下行左手',
    where: '最左边那条花括号，从高音谱表一直括到低音谱表',
    means: '大谱表：上面一行是右手（高音谱表），下面一行是左手（低音谱表）。两行共用小节线，必须横着一起读。',
    effect: '右手跑到第 1 拍第 3 个十六分时，左手那个全音符早就按下去了——读谱要按「时间」竖着对齐，不是先读完上行再读下行。',
    badge: [88, 300],
    anchor: [101, 300],
  },
  {
    id: 'clef',
    no: '02',
    name: '谱号',
    short: '𝄞 定右手、𝄢 定左手，决定「线 = 哪个音」',
    where: '每行开头：上行 𝄞（G 谱号），下行 𝄢（F 谱号）',
    means: '𝄞 的圈绕在第二线上，所以第二线是 G4；𝄢 的两个点夹住第四线，所以第四线是 F3。位置本身没有音高，是谱号给的。',
    effect: '同样是最下面一间：高音谱表读 D4，低音谱表读 F2。换个谱号不换位置，整段就全错了。',
    badge: [126, 224],
    anchor: [130, 238],
  },
  {
    id: 'key',
    no: '03',
    name: '调号',
    short: '5 个降号：B E A D G 一律降半音',
    where: '谱号右边那一串 ♭，上下两行各 5 个',
    means: '降号出现顺序永远是 B E A D G C F。五个降号 = D♭ 大调（关系小调 B♭ 小调）。它写在每行开头，管整行。',
    effect: '谱面上所有 B、E、A、D、G 都自动降，不再写临时记号。这段左手 G♭、右手 B♭ / D♭ / A♭ 全是调号给的——所以前奏一进来就是 D♭ 的味道。',
    badge: [172, 224],
    anchor: [172, 240],
  },
  {
    id: 'time',
    no: '04',
    name: '拍号',
    short: '4/4：每小节四拍，四分音符为一拍',
    where: '调号右边，上下叠着的两个 4（两行谱各写一份）',
    means: '上面的 4 = 每小节 4 拍；下面的 4 = 以四分音符为一拍。',
    effect: '这一小节必须正好 4 拍：右手 16 个十六分（16 × ¼ = 4），左手一个全音符（4 拍）。拍子数错，右手再快也和左手对不上。',
    badge: [212, 224],
    anchor: [210, 242],
  },
  {
    id: 'tempo',
    no: '05',
    name: '速度',
    short: '♩ = 72：一拍约 0.83 秒',
    where: '第一小节上方偏左',
    means: '每分钟 72 个四分音符。换算下来一个十六分只有约 0.21 秒。',
    effect: '这是整首的呼吸。72 是慢歌的速度，前奏的十六分听起来是流动的琶音，不是炫技跑动——弹快了味道就没了。',
    badge: [254, 205],
    anchor: [244, 208],
  },
  {
    id: 'dyn',
    no: '06',
    name: '力度 p',
    short: 'piano：弱，压着弹',
    where: '第一小节下方，右手第一个音底下',
    means: '弱。整段前奏都要收着。',
    effect: 'p 不是「随便轻」，是给后面的副歌留空间：这一段是伴奏织体，人声一进来不能盖住它。',
    badge: [258, 330],
    anchor: [236, 314],
    demo: 'dyn',
  },
  {
    id: 'accent',
    no: '07',
    name: '重音 >',
    short: '这 6 个音要比周围的音响一点',
    where: '每小节第 2、4 拍的第一个音上方，共 6 处',
    means: '重音记号：把这个音弹得比同组其他音突出。',
    effect: '16 个十六分本来一样重，加上 > 就有了「两拍一呼吸」的骨架：一个重音带三个轻音。没有它，整段会糊成一片。',
    badge: [292, 205],
    anchor: [292, 219],
    demo: 'accent',
  },
  {
    id: 'beam',
    no: '08',
    name: '符杠',
    short: '两根横杠 = 十六分音符，四个一组',
    where: '每拍四个音，被两根横杠连起来',
    means: '一根横杠是八分音符，两根是十六分音符。杠除了写时值，还把音「分组」。',
    effect: '一组四个音要弹得像一个动作，手腕带过去；16 个十六分 = 4 组 = 4 拍。分组读，才不会一个音一个音地数。',
    badge: [356, 216],
    anchor: [345, 258],
  },
  {
    id: 'tie',
    no: '09',
    name: '延音线',
    short: '同一个音连起来：第二个不弹，只延长',
    where: '每小节第 2 拍最后一个音，连到第 3 拍第一个音',
    means: '延音线（tie）只连同一个音高：后一个音不重新弹，把前一个音的时值加上去。',
    effect: '这一下让节奏跨过拍点：第 3 拍开头是「接着响」，不是新起。它和圆滑线（slur）不同——圆滑线连不同的音，只表示连奏。',
    badge: [346, 318],
    anchor: [346, 294],
    demo: 'tie',
  },
  {
    id: 'pedal',
    no: '10',
    name: '踏板',
    short: 'Ped. + 横线：踩住，到小钩才换',
    where: '低音谱表下方，每小节一个 Ped. 加一条横线',
    means: 'Ped. = 踩下延音踏板；横线表示一直踩着，末尾的小钩是抬手换踏板。',
    effect: '左手全音符本来就长，踏板把右手的十六分也连成一片混响——这段的氛围感一半来自它。换踏板跟着和声走：第 1 小节 G♭、第 2 小节 D♭，不能糊在一起。',
    badge: [206, 410],
    anchor: [220, 409],
  },
  {
    id: 'whole',
    no: '11',
    name: '全音符',
    short: '空心、没符干：一小节只按一次',
    where: '左手每小节两个（八度），第 1、3 小节 G♭，第 2 小节 D♭',
    means: '空心符头、没有符干 = 四拍全占满。',
    effect: '左手不是「弹一下」，是「按满一小节」。它定住和声：右手怎么跑都不离这个底。',
    badge: [176, 320],
    anchor: [220, 343],
  },
];
