// 谱面位置按「拼写」算，不按 midi 算：B♭ 要写在 B 线上，不能借 A♯ 的位置。
// 移调舞台与「按半音递增」舞台共用这一套，避免两边各写一份、慢慢走偏。
import { spellScale, type KeyRow } from '../../../../components/theory/keytable';

const LETTERS = 'CDEFGAB';
const TREBLE_BOTTOM_DIA = 30; // E4 = 4 * 7 + 2

export function stepOfSpelling(name: string, midi: number): number {
  const letter = LETTERS.indexOf(name[0]!.toUpperCase());
  const shift = name.includes('♯') ? 1 : name.includes('♭') ? -1 : 0;
  const natural = midi - shift;
  const octave = Math.floor(natural / 12) - 1;
  return octave * 7 + letter - TREBLE_BOTTOM_DIA;
}

/** 第 n 级（可跨八度）：给出 midi、音名拼写与谱面位置。 */
export function noteOf(row: KeyRow, degree: number, semis: number) {
  const midi = 60 + row.pc + semis;
  const name = spellScale(row)[degree - 1]!;
  return { midi, name, step: stepOfSpelling(name, midi) };
}
