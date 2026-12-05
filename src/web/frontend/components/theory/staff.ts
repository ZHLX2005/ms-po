// 五线谱坐标：把「MIDI 音高」翻译成「第几线 / 第几间」。
// 谱号只决定坐标原点（底线是谁），音高本身不变——这是整个谱面舞台的唯一换算入口。
import { isBlackPc, pcOf } from './theory';
import type { Clef, KeySignature, StaffDrillSpec } from './types';

/** 每个半音对应的自然音字母序号：C=0 D=1 E=2 F=3 G=4 A=5 B=6。 */
const PC_LETTER = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
/** 自然音字母对应的半音（C D E F G A B）。 */
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];

/** 自然音阶序号：C0 = 0，D0 = 1 … B0 = 6，C1 = 7。 */
export function diaOf(midi: number): number {
  const octave = Math.floor(midi / 12) - 1;
  return octave * 7 + PC_LETTER[pcOf(midi)]!;
}

/** 自然音阶序号 → MIDI（只取白键）。 */
export function midiOfDia(dia: number): number {
  const octave = Math.floor(dia / 7);
  const letter = ((dia % 7) + 7) % 7;
  return (octave + 1) * 12 + LETTER_PC[letter]!;
}

/** 高音谱表底线 E4 = 64；低音谱表底线 G2 = 43。 */
export const CLEF_BOTTOM: Record<Clef, number> = {
  treble: 64,
  bass: 43,
};

/** 音高在指定谱号里的「第几步」：0 = 底线，8 = 顶线，负数 = 下加线，>8 = 上加线。 */
export function stepOf(midi: number, clef: Clef): number {
  return diaOf(midi) - diaOf(CLEF_BOTTOM[clef]);
}

/** 第几步对应的自然音 MIDI。 */
export function midiOfStep(step: number, clef: Clef): number {
  return midiOfDia(diaOf(CLEF_BOTTOM[clef]) + step);
}

/** 这个音在谱面上需要画哪几条加线（不含五线本身）。 */
export function ledgerSteps(step: number): number[] {
  const out: number[] = [];
  if (step < 0) {
    for (let s = -2; s >= step; s -= 2) out.push(s);
  } else if (step > 8) {
    for (let s = 10; s <= step; s += 2) out.push(s);
  }
  return out;
}

/** 线 / 间的中文位置名：一线、二间、下加一线、上加二线。 */
export function stepLabel(step: number): string {
  if (step < 0) {
    const n = Math.abs(step);
    return n % 2 === 0 ? `下加${n / 2}线` : `下加${(n + 1) / 2}间`;
  }
  if (step > 8) {
    const n = step - 8;
    return n % 2 === 0 ? `上加${n / 2}线` : `上加${(n + 1) / 2}间`;
  }
  return step % 2 === 0 ? `${step / 2 + 1}线` : `${(step + 1) / 2}间`;
}

/** 黑键在谱面上的默认写法：升号。 */
export function accidentalOf(midi: number): '♯' | undefined {
  return isBlackPc(pcOf(midi)) ? '♯' : undefined;
}

/** 升号顺序 F C G D A E B，每一级升半音后的 pitch class；降号顺序相反。 */
const SHARP_PCS = [6, 1, 8, 3, 10, 5, 0];
const FLAT_PCS = [10, 3, 8, 1, 6, 11, 4];

/** 调号覆盖了哪些音级（返回 pitch class 集合）。 */
export function keySigPcs(sig?: KeySignature): Set<number> {
  if (!sig || sig.count <= 0) return new Set();
  return new Set((sig.type === 'sharp' ? SHARP_PCS : FLAT_PCS).slice(0, Math.min(7, sig.count)));
}

/** 调号里每个升降号画在第几步（高音 / 低音各有固定位置）。 */
const KEY_SIG_STEPS: Record<Clef, Record<KeySignature['type'], number[]>> = {
  treble: {
    sharp: [8, 5, 9, 6, 3, 7, 4],
    flat: [4, 7, 3, 6, 2, 5, 1],
  },
  bass: {
    sharp: [6, 3, 7, 4, 1, 5, 2],
    flat: [2, 5, 1, 4, 0, 3, -1],
  },
};

/** 调号在指定谱号上的位置（第几步），按标准写法排列。 */
export function keySigSteps(clef: Clef, sig?: KeySignature): number[] {
  if (!sig || sig.count <= 0) return [];
  return KEY_SIG_STEPS[clef][sig.type].slice(0, Math.min(7, sig.count));
}

/** 这个音在调号里已经被升降过：谱面上不再重复写临时记号。 */
export function accidentalInKey(midi: number, sig?: KeySignature): '♯' | undefined {
  if (keySigPcs(sig).has(pcOf(midi) % 12)) return undefined;
  return accidentalOf(midi);
}

/** 谱面演练的出题池：只保留落在谱表（含两条加线）内的音。 */
export function drillPool(spec: StaffDrillSpec): number[] {
  const clefs: Clef[] = spec.clef === 'both' ? ['treble', 'bass'] : [spec.clef];
  const seen = new Set<number>();
  const out: number[] = [];
  for (let midi = spec.lowMidi; midi <= spec.highMidi; midi++) {
    if (spec.naturalsOnly !== false && isBlackPc(pcOf(midi))) continue;
    const ok = clefs.some((clef) => {
      const step = stepOf(midi, clef);
      return step >= -2 && step <= 10;
    });
    if (!ok || seen.has(midi)) continue;
    seen.add(midi);
    out.push(midi);
  }
  return out;
}

/** 大谱表：同一个音在两行谱上各自的位置（用于对照 C4 这类跨界音）。 */
export function clefForMidi(midi: number, clef: Clef | 'grand'): Clef[] {
  if (clef !== 'grand') return [clef];
  return ['treble', 'bass'];
}
