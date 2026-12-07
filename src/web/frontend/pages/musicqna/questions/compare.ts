// 对比问题：把两个只差一点点的结构放在同一台琴上。
import type { QuestionSpec } from '../types';
import { C4, chordStepSide, sideFromChord } from './helpers';

export const compareQuestions: QuestionSpec[] = [
  {
    slug: 'triad-vs-seventh',
    scenarioOf: 'scenario-chord-stack',
    prompt: 'C 大三和弦加上大七度，为什么就从「稳定」变成了「悬在半空」？',
    hint: 'A 侧三和弦，B 侧 maj7；注意第 4 个音 B 与根音 C 的半音关系。',
    tags: ['和弦', '对比'],
    visual: 'compare',
    intro: '七和弦不是「多一个音」那么简单：七度音把三和弦的稳定感拉开，产生解决的方向。',
    compare: [
      sideFromChord(C4, 'maj', 'A · C 大三和弦', ['C4 E4 G4', '3 个音', '稳定、明亮']),
      sideFromChord(C4, 'maj7', 'B · Cmaj7', ['C4 E4 G4 B4', '4 个音', '大七度制造悬浮']),
    ],
    steps: [
      chordStepSide(C4, 'maj', 'A · C 大三和弦', 'A'),
      chordStepSide(C4, 'maj7', 'B · Cmaj7', 'B'),
    ],
    facts: [
      'Cmaj7 = C-E-G-B；B 与 C 只差 11 个半音（大七度）。',
      '七度音不是「装饰」，它改变和弦的解决方向：maj7 向内收，属七向外解决。',
      '同一个根音的 triad 与 maj7，听感差异主要来自第 4 个音。',
    ],
  },
  {
    slug: 'sus-vs-major',
    scenarioOf: 'scenario-chord-stack',
    prompt: 'C 大三和弦把三度换成四度，为什么会变得「悬置」？',
    hint: 'A 侧 C-E-G，B 侧 C-F-G；比较 E4 与 F4。',
    tags: ['和弦', '对比'],
    visual: 'compare',
    intro: 'sus（挂留）不是另一种三度，而是把三度暂时拿掉：没有大小调倾向，所以悬置。',
    compare: [
      sideFromChord(C4, 'maj', 'A · C 大三和弦', ['R C4', '3 E4', '5 G4', '明确的大调']),
      sideFromChord(C4, 'sus4', 'B · Csus4', ['R C4', '4 F4', '5 G4', '无三度，悬置']),
    ],
    steps: [
      chordStepSide(C4, 'maj', 'A · C 大三和弦', 'A'),
      chordStepSide(C4, 'sus4', 'B · Csus4', 'B'),
    ],
    facts: [
      'sus4 把 3 级 E 换成 4 级 F；4 与 5 只差一个全音，所以张力被「挂住」。',
      '挂留和弦常用来延迟解决：Csus4 → C 大三和弦，F 落回 E。',
      'sus2 则是把 3 级换成 2 级；两种 sus 都暂时抹掉大小调色彩。',
    ],
  },
];
