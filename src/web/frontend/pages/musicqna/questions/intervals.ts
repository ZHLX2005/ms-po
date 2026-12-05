// 音程问题：度数、半音、频率比、听辨对比。
import type { QuestionSpec } from '../types';
import { INTERVALS, freqOf, noteName } from '../../../components/theory/theory';
import { C4, note } from './helpers';

const P5 = INTERVALS.find((i) => i.semis === 7)!;
const P8 = INTERVALS.find((i) => i.semis === 12)!;

export const intervalQuestions: QuestionSpec[] = [
  {
    slug: 'octave-vs-fifth',
    prompt: '纯五度和纯八度，听起来都「协和」，差别到底在哪？',
    hint: 'A 侧 C4–G4，B 侧 C4–C5；注意八度像同一个音变高，五度是两个不同的音。',
    tags: ['音程', '对比'],
    visual: 'compare',
    intro: '协和不是「一样」：五度是两个音级协作，八度是同一个音名的复制。',
    compare: [
      {
        title: 'A · 纯五度',
        subtitle: 'P5 · 7 半音 · 3 : 2',
        notes: [note(C4, 'R', 'root'), note(C4 + 7, '5')],
        lines: ['C4 → G4', '频率比 3 : 2', '五度圈的基本步长'],
      },
      {
        title: 'B · 纯八度',
        subtitle: 'P8 · 12 半音 · 2 : 1',
        notes: [note(C4, 'R', 'root'), note(C4 + 12, '8')],
        lines: ['C4 → C5', '频率恰好翻倍', '音名相同，高度不同'],
      },
    ],
    steps: [
      { label: 'A · 纯五度', detail: `C4 ${freqOf(C4).toFixed(1)} Hz + G4 ${freqOf(C4 + 7).toFixed(1)} Hz`, notes: [note(C4, 'R', 'root'), note(C4 + 7, '5')], side: 'A', duration: 850 },
      { label: 'B · 纯八度', detail: `C4 ${freqOf(C4).toFixed(1)} Hz + C5 ${freqOf(C4 + 12).toFixed(1)} Hz`, notes: [note(C4, 'R', 'root'), note(C4 + 12, '8')], side: 'B', duration: 850 },
    ],
    facts: [
      `纯五度：${P5.ratio}，${P5.cents} cents；纯八度：${P8.ratio}，${P8.cents} cents。`,
      '八度频率翻倍，所以两个音在音高感知上会被合并成「同一个音」。',
      '五度是五度圈的基础：从任何一个音走 7 个半音，就得到它的属音。',
    ],
  },
  {
    slug: 'all-intervals',
    prompt: '从 C4 出发，13 种音程分别落在哪些键上？',
    hint: '自动演示会逐个点亮上方音；看半音数，不要只背名字。',
    tags: ['音程', '基础'],
    visual: 'roll',
    intro: '音程 = 两个音之间的距离；半音数是唯一不会骗人的尺子。',
    steps: INTERVALS.map((iv) => ({
      label: `${iv.short} · ${iv.name}`,
      detail: `${noteName(C4)} → ${noteName(C4 + iv.semis)} · ${iv.semis} 半音 · ${iv.ratio}`,
      notes: [note(C4, 'R', 'root'), note(C4 + iv.semis, iv.short)],
      duration: 480,
    })),
    facts: [
      '0 / 12 半音都是「同音 / 八度」，一个在原点，一个绕了一圈。',
      '3 / 4 半音是三度：小三 3、大三 4；这是大/小和弦的分水岭。',
      '6 半音是三全音：增四度与减五度是同一个距离的两个名字。',
    ],
  },
  {
    slug: 'a4-frequency',
    prompt: 'A4 = 440 Hz，那 A3 和 A5 各是多少？',
    hint: '听三个 A，看频率数字；每低一个八度就是除以 2。',
    tags: ['音程', '音色', '基础'],
    visual: 'roll',
    intro: '十二平均律把八度切成 12 等份；频率按 2^(n/12) 增长。',
    steps: [
      { label: 'A3', detail: `${freqOf(57).toFixed(2)} Hz`, notes: [note(57, 'A3', 'root')], duration: 700 },
      { label: 'A4', detail: `${freqOf(69).toFixed(2)} Hz`, notes: [note(69, 'A4', 'tone')], duration: 700 },
      { label: 'A5', detail: `${freqOf(81).toFixed(2)} Hz`, notes: [note(81, 'A5', 'tone')], duration: 700 },
    ],
    facts: [
      'A3 = 220 Hz，A4 = 440 Hz，A5 = 880 Hz：八度就是 ×2 / ÷2。',
      '半音频率比 = 2^(1/12) ≈ 1.05946；这就是为什么钢琴不是「整数频率比」。',
      '十二平均律牺牲了纯律的简单比例，换来了所有调都能自由转调。',
    ],
  },
  {
    slug: 'harmonic-series',
    prompt: 'C4 的泛音列，为什么第 2、3、4 泛音正好落在 C5、G5、C6？',
    hint: '基频 1× 是 C4；2× 频率翻倍就是 C5，3× 落在 G5，4× 再翻倍到 C6。',
    tags: ['音程', '音色', '基础'],
    visual: 'roll',
    intro: '泛音列是同一根「弦」的整数倍振动：倍率决定音高，倍数决定它离基音多远。',
    steps: [
      { label: '1× · C4', detail: `${freqOf(60).toFixed(1)} Hz · 基频`, notes: [note(60, '1×', 'root')], duration: 800 },
      { label: '2× · C5', detail: `${freqOf(72).toFixed(1)} Hz · 频率翻倍，听感高一个八度`, notes: [note(72, '2×', 'tone')], duration: 800 },
      { label: '3× · G5', detail: `${freqOf(79).toFixed(1)} Hz · 八度 + 纯五度`, notes: [note(79, '3×', 'tone')], duration: 800 },
      { label: '4× · C6', detail: `${freqOf(84).toFixed(1)} Hz · 两个八度`, notes: [note(84, '4×', 'tone')], duration: 800 },
    ],
    facts: [
      '第 n 泛音 = 基频 × n；不是「第 n 个音」，而是同一根弦的第 n 种振动模式。',
      '2× 是八度，3× 是八度+五度，4× 是两个八度；这就是泛音列的自然音程。',
      '钢琴键上按 12 平均律近似这些整数倍；真实弦的泛音会略偏高（弦刚度导致）。',
    ],
  },
];
