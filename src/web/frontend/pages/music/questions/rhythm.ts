// 节奏问题：把步进/切分落到网格，并由钢琴自动踩点。
import type { QuestionSpec } from '../types';
import { C4, note } from './helpers';

function hitStep(beat: number, label: string, detail: string): QuestionSpec['steps'][number] {
  return {
    label,
    detail,
    notes: [note(C4, String(beat + 1), beat % 4 === 0 ? 'root' : 'accent')],
    duration: 380,
    beat,
  };
}

export const rhythmQuestions: QuestionSpec[] = [
  {
    slug: 'syncopation',
    prompt: '切分节奏的重音为什么总落在「不该落」的格子上？',
    hint: '先看 16 格里的落点，再让钢琴踩一遍；注意被强调的格子不是每拍的第一格。',
    tags: ['节奏', '对比'],
    visual: 'grid',
    intro: '把重音从拍点挪到反拍，就得到切分：不是速度变化，而是「重心错位」。',
    grid: {
      cells: 16,
      hits: [0, 2, 5, 7, 10, 12, 15],
      caption: '4/4 的 16 个十六分格；橙点为重音落点',
    },
    steps: [
      hitStep(0, '第 1 格 · 强拍', '落点 0：拍点上的正拍'),
      hitStep(2, '第 3 格 · 反拍', '落点 2：第一拍内部的第三个十六分格'),
      hitStep(5, '第 6 格 · 弱拍切分', '落点 5：第二拍内部的第二个十六分格'),
      hitStep(7, '第 8 格 · 反拍', '落点 7：第二拍末尾的反拍'),
      hitStep(10, '第 11 格 · 弱拍切分', '落点 10：第三拍内部的第三个十六分格'),
      hitStep(12, '第 13 格 · 强拍', '落点 12：第四拍拍点'),
      hitStep(15, '第 16 格 · 收尾', '落点 15：最后一格的弱位'),
    ],
    facts: [
      '4/4 每拍 4 个十六分格；拍点分别在 0 / 4 / 8 / 12。',
      '切分的听感来自「该落的地方没落、不该落的地方落了」。',
      '先数 16 格，再练「脚踩拍点、手打反拍」，这是放克/拉丁的入门功。',
    ],
  },
  {
    slug: 'three-four-meter',
    prompt: '3/4 拍为什么听起来像「圆舞曲」，而 4/4 更像「走路」？',
    hint: '网格只有 12 格；每 4 格一拍，三拍一循环。',
    tags: ['节奏', '基础'],
    visual: 'grid',
    intro: '拍号决定循环长度：3/4 每小节 3 拍，4/4 每小节 4 拍；重音位置跟着循环走。',
    grid: {
      cells: 12,
      hits: [0, 4, 8, 10],
      caption: '3/4 的 12 个十六分格；每 4 格 = 一拍',
    },
    steps: [
      hitStep(0, '第 1 拍', '强拍：小节的第一拍'),
      hitStep(4, '第 2 拍', '弱拍：第二拍'),
      hitStep(8, '第 3 拍', '弱拍：第三拍'),
      hitStep(10, '第 3 拍后半', '弱位收尾，制造圆舞曲的旋转感'),
    ],
    facts: [
      '3/4 = 每小节 3 个四分音符；4/4 = 每小节 4 个。',
      '拍号不是速度，是循环；速度看 BPM，循环看拍号。',
      '圆舞曲的「旋转」来自三拍循环的重心：强—弱—弱。',
    ],
  },
];
