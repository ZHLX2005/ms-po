// 问题数据的构建器：把乐理纯函数变成「可自动播放的步骤 + 钢琴批注」。
// 一个步骤 = 一次声音事件（单音 / 和弦 / 对比侧），duration 决定自动播放的停留时间。
import { CHORDS, SCALES, chordTones, freqOf, noteName, pcOf, type ChordDef, type ScaleDef } from '../../../components/theory/theory';
import type { CompareSide, DemoNote, DemoStep, Side } from '../types';

export const C4 = 60;

export function note(midi: number, role?: string, tone: DemoNote['tone'] = 'tone'): DemoNote {
  return { midi, role, tone, label: role };
}

export function scaleDef(id: string): ScaleDef {
  return SCALES.find((s) => s.id === id) ?? SCALES[0]!;
}

export function chordDef(id: string): ChordDef {
  return CHORDS.find((c) => c.id === id) ?? CHORDS[0]!;
}

/** 一条音阶逐级点亮：每级一个步骤。 */
export function scaleSteps(rootMidi: number, scaleId: string): DemoStep[] {
  const scale = scaleDef(scaleId);
  return scale.intervals.map((semis, i) => {
    const midi = rootMidi + semis;
    const degree = scale.degrees[i] ?? String(i + 1);
    return {
      label: `第 ${degree} 级`,
      detail: `${noteName(midi)} · ${freqOf(midi).toFixed(1)} Hz · 距主音 ${semis} 半音`,
      notes: [note(midi, degree, i === 0 ? 'root' : 'tone')],
      duration: 480,
    };
  });
}

/** 整条音阶作为一个步骤（对比题用）。 */
export function scaleStep(rootMidi: number, scaleId: string, label: string): DemoStep {
  const scale = scaleDef(scaleId);
  return {
    label,
    detail: `${scale.name} · ${scale.desc}`,
    notes: scale.intervals.map((semis, i) => note(rootMidi + semis, scale.degrees[i], i === 0 ? 'root' : 'tone')),
    duration: 1050,
  };
}

export function chordNotes(rootMidi: number, chordId: string, inversion = 0): DemoNote[] {
  const chord = chordDef(chordId);
  return chordTones(rootMidi, chord, inversion).map((midi, i) => note(midi, chord.roles[i], i === 0 ? 'root' : 'tone'));
}

export function chordStep(rootMidi: number, chordId: string, label: string, inversion = 0): DemoStep {
  const chord = chordDef(chordId);
  return {
    label,
    detail: `${chord.name} · ${chord.desc}`,
    notes: chordNotes(rootMidi, chordId, inversion),
    duration: 900,
  };
}

export function sideFromScale(rootMidi: number, scaleId: string, title: string, lines: string[]): CompareSide {
  const scale = scaleDef(scaleId);
  return {
    title,
    subtitle: scale.en,
    notes: scale.intervals.map((semis, i) => note(rootMidi + semis, scale.degrees[i], i === 0 ? 'root' : 'tone')),
    lines,
  };
}

export function sideFromChord(rootMidi: number, chordId: string, title: string, lines: string[]): CompareSide {
  const chord = chordDef(chordId);
  return {
    title,
    subtitle: chord.name,
    notes: chordNotes(rootMidi, chordId),
    lines,
  };
}

export function scaleStepSide(rootMidi: number, scaleId: string, label: string, side: Side): DemoStep {
  return { ...scaleStep(rootMidi, scaleId, label), side };
}

export function chordStepSide(rootMidi: number, chordId: string, label: string, side: Side, inversion = 0): DemoStep {
  return { ...chordStep(rootMidi, chordId, label, inversion), side };
}

/** 给定一个 MIDI，它上方紧邻的键（+1 半音；黑键优先，白键例外也兼容）。 */
export function upperNeighbor(midi: number): number {
  return midi + 1;
}

export function pcLabel(midi: number): string {
  return `${noteName(midi)} (${pcOf(midi)})`;
}
