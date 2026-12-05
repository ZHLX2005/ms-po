// 音阶问题：主音、级数、公式、对比关系大/小调与调式。
import type { QuestionSpec } from '../types';
import { SCALES, scaleStepFormula } from '../../../components/theory/theory';
import { C4, scaleStepSide, scaleSteps, sideFromScale } from './helpers';

const MAJOR = SCALES.find((s) => s.id === 'major')!;
const major = scaleStepFormula(MAJOR);

export const scaleQuestions: QuestionSpec[] = [
  {
    slug: 'c-major-scale',
    prompt: 'C 大调的七个音，在钢琴上分别落在哪？',
    hint: '从 C4 开始逐级点亮；公式 2-2-1-2-2-2-1。先听亮度，再记「级数 → 键位」。',
    tags: ['音阶', '基础'],
    visual: 'roll',
    intro: '主音 C4 + 自然大调。每个音先在琴上找到位置，再听它离主音几个半音。',
    steps: scaleSteps(C4, 'major'),
    facts: [
      '自然大调由 5 个全音和 2 个半音组成，半音固定落在第 3→4、7→1 级之间。',
      `本问题公式：${major}（2 表示全音，1 表示半音）。`,
      '第 1 级是主音，第 5 级是属音；这两级决定调性与收束感。',
    ],
  },
  {
    slug: 'major-vs-minor-scale',
    prompt: 'C 大调和 C 自然小调，听感和键位到底差在哪几个音？',
    hint: 'A 侧先放大调，B 侧再放小调；注意第 3、6、7 级。',
    tags: ['音阶', '对比'],
    visual: 'compare',
    intro: '同一个主音 C，两种音阶只差三个音：♭3、♭6、♭7。',
    compare: [
      sideFromScale(C4, 'major', 'A · C 大调', ['第 3 级 E', '第 6 级 A', '第 7 级 B']),
      sideFromScale(C4, 'naturalMinor', 'B · C 自然小调', ['第 3 级 E♭', '第 6 级 A♭', '第 7 级 B♭']),
    ],
    steps: [
      scaleStepSide(C4, 'major', 'A · 大调', 'A'),
      scaleStepSide(C4, 'naturalMinor', 'B · 小调', 'B'),
    ],
    facts: [
      '大调 → 小调只改三个音：3 级降半音、6 级降半音、7 级降半音。',
      '这三个降号把「明亮」拉向「暗色」，但主音与 5 级不动，所以仍是同一个调中心。',
      'C 自然小调与 E♭ 大调共享调号（三个降号），关系大小调因此能互相转调。',
    ],
  },
  {
    slug: 'dorian-mode',
    prompt: 'C 多利亚调式为什么听起来像小调，却不那么忧郁？',
    hint: '逐级听一遍，重点看第 6 级：它是大六度 A，而不是 A♭。',
    tags: ['音阶', '对比'],
    visual: 'roll',
    intro: '多利亚 = 自然小调把第 6 级升回大六度；小调的骨架 + 大调的一束光。',
    steps: scaleSteps(C4, 'dorian'),
    facts: [
      'C 多利亚音阶：C D E♭ F G A B♭；与 C 自然小调只差第 6 级。',
      '第 6 级 A 让旋律有「上扬」的开口，爵士 ii–V 里的 ii 常写成多利亚。',
      '调式不是另一套键，而是同一批键换一个主音听；主音决定你听到的「家」。',
    ],
  },
];
