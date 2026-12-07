// 和弦问题：结构、转位、进行、七和弦。
import type { QuestionSpec } from '../types';
import { CHORDS } from '../../../components/theory/theory';
import { C4, chordNotes, chordStep, chordStepSide, sideFromChord } from './helpers';

const MAJ = CHORDS.find((c) => c.id === 'maj')!;

export const chordQuestions: QuestionSpec[] = [
  {
    slug: 'c-major-triad',
    scenarioOf: 'scenario-chord-stack',
    prompt: 'C 大三和弦的 R、3、5，在琴上是怎么叠起来的？',
    hint: '先只点根音，再加三度，最后加五度；听每一步「厚度」的变化。',
    tags: ['和弦', '基础'],
    visual: 'roll',
    intro: '和弦是关系，不是三个孤立的音：根音决定名字，三度决定大小，五度决定稳定。',
    steps: [
      { label: 'R · 根音', detail: 'C4 · 和弦的名字由根音决定', notes: chordNotes(C4, 'maj').slice(0, 1), duration: 600 },
      { label: 'R + 3', detail: 'C4 + E4 · 大三度，明亮的来源', notes: chordNotes(C4, 'maj').slice(0, 2), duration: 700 },
      { label: 'R + 3 + 5', detail: 'C4 + E4 + G4 · 完整大三和弦', notes: chordNotes(C4, 'maj'), duration: 900 },
    ],
    facts: [
      `${MAJ.name}：${MAJ.intervals.join(' / ')} 半音，角色 ${MAJ.roles.join(' · ')}。`,
      '三度决定「大 / 小」：E4 是大三度，E♭4 就变成小三和弦。',
      '五度决定稳定：G4 是纯五度；若变成 G♭4，就成了减三和弦。',
    ],
  },
  {
    slug: 'chord-inversions',
    scenarioOf: 'scenario-chord-stack',
    prompt: 'C 大三和弦转位之后，为什么听起来还是同一个和弦？',
    hint: '原位 → 第一转位 → 第二转位，盯住三个音只是换了「谁在最低」。',
    tags: ['和弦', '对比'],
    visual: 'roll',
    intro: '转位不改变音级集合，只改变最低音与键位分布；耳朵听到的和声功能不变。',
    steps: [
      chordStep(C4, 'maj', '原位 · R 在最低', 0),
      chordStep(C4, 'maj', '第一转位 · 3 在最低', 1),
      chordStep(C4, 'maj', '第二转位 · 5 在最低', 2),
    ],
    facts: [
      '原位 C-E-G；第一转位 E-G-C；第二转位 G-C-E。',
      '转位改变「低音」与声部排列，但和弦名仍按根音 C 叫。',
      '低音决定听感重心：第一转位更流动，第二转位更像「挂在 5 级上」。',
    ],
  },
  {
    slug: 'ii-v-i',
    prompt: 'ii–V–I 为什么是爵士和流行里最顺的三步？',
    hint: 'Dm → G → C；每一步听根音走位，最后落在主和弦。',
    tags: ['和弦', '节奏'],
    visual: 'roll',
    intro: 'ii–V–I 是「上主 → 属 → 主」的收束：先把张力搭起来，再用属和弦解决。',
    steps: [
      chordStep(62, 'min7', 'ii · Dm7', 0),
      chordStep(67, 'dom7', 'V · G7', 0),
      chordStep(60, 'maj7', 'I · Cmaj7', 0),
    ],
    facts: [
      'Dm7（ii）→ G7（V）→ Cmaj7（I）：根音 2 → 5 → 1。',
      '属七的 3 与 ♭7 构成三全音，天然指向主和弦的 1 与 3。',
      '把 ii 换成 ii–V 的替代（如 ♭II7）会得到另一种「门外汉觉得怪、耳朵觉得顺」的张力。',
    ],
  },
  {
    slug: 'major-vs-minor-chord',
    scenarioOf: 'scenario-chord-stack',
    prompt: 'C 大三和弦与 C 小三和弦，只差一个键，为什么听感完全不同？',
    hint: 'A 侧大三，B 侧小三；比较第 3 号音 E 与 E♭。',
    tags: ['和弦', '对比'],
    visual: 'compare',
    intro: '同一个根音、同一个五度，三度音上下移动一个半音就换了「性别」。',
    compare: [
      sideFromChord(C4, 'maj', 'A · C 大三和弦', ['R C4', '3 E4', '5 G4']),
      sideFromChord(C4, 'min', 'B · C 小三和弦', ['R C4', '♭3 E♭4', '5 G4']),
    ],
    steps: [
      chordStepSide(C4, 'maj', 'A · C 大三和弦', 'A'),
      chordStepSide(C4, 'min', 'B · C 小三和弦', 'B'),
    ],
    facts: ['大三度 = 4 个半音；小三度 = 3 个半音。', '五度不变时，三度是唯一决定「大 / 小」的音。', '这就是为什么换和弦先看三音。'],
  },
];
