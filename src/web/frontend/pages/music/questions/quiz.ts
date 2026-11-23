// 验证问题：不靠选项，直接在钢琴上点出答案。
import type { QuestionSpec } from '../types';

export const quizQuestions: QuestionSpec[] = [
  {
    slug: 'find-c4',
    prompt: '不看琴键标签，你能在 88 键上找到 C4 吗？',
    hint: '先找 C，再找第 4 个八度；点任意一个 C 都算对，答完会显示位置。',
    tags: ['验证', '基础'],
    visual: 'roll',
    intro: '把「音名 → 键位」变成肌肉记忆：先认 C，再用八度推算。',
    steps: [],
    quiz: {
      expectedPc: 0,
      success: '正确：C4 就在中央 C 附近（60）。',
      fail: '再找找：C 是白键，位于每两个黑键一组的左侧。',
    },
    facts: ['C4 = MIDI 60，中央 C；88 键里有很多个 C。', '每个 C 都在「两个黑键一组的左边」。', '找到 C 之后，数白键就能推出 D/E/F/G/A/B。'],
  },
  {
    slug: 'find-f-sharp',
    prompt: '点出 F♯4：它在钢琴上是黑键还是白键？',
    hint: 'F♯ 与 G♭ 是同一个键；先找 F，再向右上方的黑键走一步。',
    tags: ['验证', '基础'],
    visual: 'roll',
    intro: '黑键没有独立音名：它同时是下方音的升号、上方音的降号。这叫声名等音。',
    steps: [],
    quiz: {
      expectedPc: 6,
      success: '正确：F♯4 是黑键，位于 F4 与 G4 之间。',
      fail: '再找找：先定位 F4，再点它右上方最近的黑键。',
    },
    facts: ['F♯4 = MIDI 66；G♭4 也是 MIDI 66，同一个键。', '一个黑键有两个等音名，具体写哪个由调号决定。', '在 G 大调里它叫 F♯；在 D♭ 大调里它可能叫 G♭。'],
  },
  {
    slug: 'find-third-degree',
    prompt: '点出 C 大调的第 3 级：它在琴上离主音几格？',
    hint: '从 C4 出发，数到第 3 个音级；不是数第 3 个白键，是数音级。',
    tags: ['验证', '音阶'],
    visual: 'roll',
    intro: '级数是音阶内部的序号；C 大调的 3 级是 E，距主音 4 个半音。',
    steps: [],
    quiz: {
      expectedPc: 4,
      success: '正确：C 大调的 3 级 = E4，距 C4 四个半音。',
      fail: '再找找：C 大调 1=C、2=D、3=E；E 在 C 右侧第 4 个半音。',
    },
    facts: ['第 3 级决定和弦的大/小：E 是大三度，E♭ 是小三度。', '级数不是键位距离：C→E 是 4 个半音，C→D 只有 2 个。', '把 1–7 级都在琴上点一遍，比背音阶名字更有用。'],
  },
];
