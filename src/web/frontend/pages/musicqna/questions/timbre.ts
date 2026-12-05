// 音色问题：同一个音高，谐波配方不同，听感就不同。
import type { QuestionSpec } from '../types';
import { freqOf } from '../../../components/theory/theory';
import { C4, note } from './helpers';

export const timbreQuestions: QuestionSpec[] = [
  {
    slug: 'same-pitch-different-timbre',
    prompt: '同一个 C4，为什么钢琴、纯正弦和钟听起来完全不同？',
    hint: '音高相同（都是 261.6 Hz），区别只在谐波比例与包络。',
    tags: ['音色', '对比'],
    visual: 'explain',
    intro: '声音 = 基频 + 谐波列 + 包络。基频决定音高，谐波比例决定音色，包络决定质感。',
    steps: [
      {
        label: '纯正弦 · 只有基频',
        detail: '261.6 Hz 一根正弦；频谱只有 1× 峰，听感最干净。',
        notes: [note(C4, '1×', 'root')],
        duration: 1000,
        timbreId: 'sine',
      },
      {
        label: '钢琴 · 宽谐波 + 快衰减',
        detail: '1× 到 8× 都有能量，且快速衰减；频谱是多根等间距峰。',
        notes: [note(C4, '1×', 'root')],
        duration: 1000,
        timbreId: 'piano',
      },
      {
        label: '钟 · 高频谐波突出',
        detail: '2× / 3× / 5× 被放大，衰减更长；听感偏金属。',
        notes: [note(C4, '1×', 'root')],
        duration: 1000,
        timbreId: 'bell',
      },
    ],
    facts: [
      'C4 基频 261.6 Hz；2× 谐波 523.3 Hz，3× 784.9 Hz，依此类推。',
      '谐波都是基频整数倍时，听起来是「一个音」；非整数倍容易听成噪音或金属。',
      '音色不是玄学：把谐波振幅画出来，就是一条可比较的曲线。',
    ],
  },
  {
    slug: 'waveform-shapes',
    prompt: '同样是 C4，正弦、方波、锯齿波为什么听起来完全不同？',
    hint: '盯住左边波形和右边谐波条：波形越「折」，谐波越多，听感越亮。',
    tags: ['音色', '对比'],
    visual: 'wave',
    intro: '波形是谐波的加法结果。正弦只有一个谐波；方波/锯齿把更多奇数或全部谐波叠进来。',
    steps: [
      {
        label: '正弦 · 一条弧线',
        detail: `只有 1× 基频 ${freqOf(C4).toFixed(1)} Hz；波形最圆，听感最纯。`,
        notes: [note(C4, '1×', 'root')],
        duration: 1100,
        timbreId: 'sine',
      },
      {
        label: '方波 · 奇次谐波 1/n',
        detail: '3×、5×、7× 依次出现；波形变方，边缘越硬，听感越亮。',
        notes: [note(C4, '1×', 'root')],
        duration: 1100,
        timbreId: 'square',
      },
      {
        label: '锯齿波 · 全部谐波 1/n',
        detail: '每一个整数倍都有能量；波形像锯齿，频谱最密。',
        notes: [note(C4, '1×', 'root')],
        duration: 1100,
        timbreId: 'saw',
      },
    ],
    facts: [
      '正弦波只有基频；方波只含奇次谐波；锯齿波含全部整数倍谐波。',
      '谐波数量与相对振幅决定「亮度 / 粗糙度」，不是音量大小。',
      '合成器里的 oscillator 就是在选这条波形配方；滤波器再削掉一部分谐波。',
    ],
  },
  {
    slug: 'sound-envelope',
    prompt: '钢琴是「敲」出来的，风琴是「推」出来的：差别在包络哪一段？',
    hint: '左边是波形，右边是音量包络；听 attack 的软硬和 release 的长短。',
    tags: ['音色', '基础'],
    visual: 'wave',
    intro: '包络（ADSR）决定声音的「起、落、余」。同一个 C4，换包络就像换了一件乐器。',
    steps: [
      {
        label: '钢琴 · 快 attack + 短 decay',
        detail: `attack 6 ms，decay 240 ms：敲下去立刻响，随后快速掉下来。`,
        notes: [note(C4, 'C4', 'root')],
        duration: 1100,
        timbreId: 'piano',
      },
      {
        label: '风琴 · 慢 attack + 长 release',
        detail: 'attack 50 ms，release 250 ms：音量被「推」上来，松手后还留一点尾。',
        notes: [note(C4, 'C4', 'root')],
        duration: 1100,
        timbreId: 'organ',
      },
      {
        label: '钟 · 更长衰减',
        detail: 'decay 500 ms、release 300 ms：余音拖得久，金属感来自高频谐波。',
        notes: [note(C4, 'C4', 'root')],
        duration: 1100,
        timbreId: 'bell',
      },
    ],
    facts: [
      'ADSR = Attack（起音）/ Decay（衰减）/ Sustain（保持）/ Release（释放）。',
      'attack 越短越像「敲 / 击」，越长越像「推 / 拉」。',
      'release 决定松手后的余音；它和 decay 是两件事（一个是按住时，一个是松开后）。',
    ],
  },
];
