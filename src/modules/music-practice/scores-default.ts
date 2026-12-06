// 内置练习谱：首次打开「跟手练习」时就有东西可练，同时是练习谱 JSON 的活样例。
//
// 这里只放「默认值」——store 里的同 id 记录会覆盖它（见 actions/score-list.ts）。
// 写法刻意贴着简谱截图：degree 是简谱级数（1–7，0 = 休止），octave 是加点，
// len 以四分音符为 1 拍。音高换算与五线谱坐标由前端 model 负责，这里不做算术。
//
// 第三首是双手谱：measures 用 { R, L } 两个声部，各自累加时值——右手八分、左手二分。
// 第四首是从 MusicXML 导入的成熟曲子（爱乐之城）：三个声部的写法照旧，只是数据来自识谱结果，
// 正好当「外面认出来的谱子长什么样」的样例。
// 这种「同一拍上时值不同」的写法只有双手谱才需要，也是接入成熟谱子的入口形态。
import type { PracticeNote, PracticeScore } from './schemas.js';

const f = (degree: number, finger: number, len = 1, extra: Partial<PracticeNote> = {}): PracticeNote => ({
  degree,
  len,
  finger,
  ...extra,
});

/** 右手（高音谱表）：不写 octave 就是中音区。 */
const rh = (degree: number, finger: number, len = 1, extra: Partial<PracticeNote> = {}): PracticeNote => ({
  degree,
  len,
  finger,
  hand: 'R',
  ...extra,
});

/** 左手（低音谱表）：默认低一个八度，需要更低时写 octave: -2。 */
const lh = (degree: number, finger: number, len = 1, extra: Partial<PracticeNote> = {}): PracticeNote => ({
  degree,
  len,
  finger,
  hand: 'L',
  octave: -1,
  ...extra,
});

export const PRACTICE_SCORE_DEFAULTS: PracticeScore[] = [
  {
    id: 'ode-to-joy',
    title: '欢乐颂',
    subtitle: '贝多芬 · 第九交响曲主题',
    source: '内置示例',
    key: 'C',
    timeSig: [4, 4],
    bpm: 96,
    clef: 'treble',
    note: '右手 C 位置起步：1 2 3 4 5 对应拇指到小指。',
    measures: [
      [f(3, 3), f(3, 3), f(4, 4), f(5, 5)],
      [f(5, 5), f(4, 4), f(3, 3), f(2, 2)],
      [f(1, 1), f(1, 1), f(2, 2), f(3, 3)],
      [f(3, 3, 1.5), f(2, 2, 0.5), f(2, 2, 2)],
      [f(3, 3), f(3, 3), f(4, 4), f(5, 5)],
      [f(5, 5), f(4, 4), f(3, 3), f(2, 2)],
      [f(1, 1), f(1, 1), f(2, 2), f(3, 3)],
      [f(2, 2, 1.5), f(1, 1, 0.5), f(1, 1, 2)],
    ],
  },
  {
    id: 'twinkle',
    title: '小星星',
    subtitle: '法国民谣主题（1=C，4/4）',
    source: '内置示例',
    key: 'C',
    timeSig: [4, 4],
    bpm: 88,
    clef: 'treble',
    phrases: [
      { name: '第 1 句', from: 0, to: 4 },
      { name: '第 2 句', from: 4, to: 8 },
      { name: '第 3 句', from: 8, to: 12 },
    ],
    measures: [
      [f(1, 1), f(1, 1), f(5, 5), f(5, 5)],
      [f(6, 5), f(6, 5), f(5, 5, 2)],
      [f(4, 4), f(4, 4), f(3, 3), f(3, 3)],
      [f(2, 2), f(2, 2), f(1, 1, 2)],
      [f(5, 5), f(5, 5), f(4, 4), f(4, 4)],
      [f(3, 3), f(3, 3), f(2, 2, 2)],
      [f(5, 5), f(5, 5), f(4, 4), f(4, 4)],
      [f(3, 3), f(3, 3), f(2, 2, 2)],
      [f(1, 1), f(1, 1), f(5, 5), f(5, 5)],
      [f(6, 5), f(6, 5), f(5, 5, 2)],
      [f(4, 4), f(4, 4), f(3, 3), f(3, 3)],
      [f(2, 2), f(2, 2), f(1, 1, 2)],
    ],
  },
  {
    id: 'two-hand-etude',
    title: '双手练习曲',
    subtitle: '降 E 大调 · 大谱表 · 右手旋律 + 左手伴奏',
    source: '内置示例',
    key: 'Eb',
    timeSig: [4, 4],
    bpm: 76,
    clef: 'grand',
    note: '右手在高音谱表、左手在低音谱表，同一拍上两只手一起弹；八分 / 十六分按拍连梁，第 3 小节末尾有延音线。',
    phrases: [
      { name: '第 1 句', from: 0, to: 2 },
      { name: '第 2 句', from: 2, to: 4 },
      { name: '第 3 句', from: 4, to: 6 },
      { name: '第 4 句', from: 6, to: 8 },
    ],
    measures: [
      { marks: ['mf'], R: [rh(3, 2), rh(3, 2), rh(4, 3), rh(5, 4)], L: [lh(1, 5, 2), lh(5, 2, 2)] },
      { R: [rh(5, 4), rh(4, 3), rh(3, 2), rh(2, 1)], L: [lh(1, 5, 2), lh(5, 2, 2)] },
      {
        R: [rh(1, 1), rh(1, 1, 0.5), rh(2, 2, 0.5), rh(3, 3), rh(3, 3, 1, { tie: true })],
        L: [lh(6, 3, 2, { octave: -2 }), lh(4, 1, 2, { octave: -2 })],
      },
      { R: [rh(3, 3), rh(2, 2), rh(1, 1, 2)], L: [lh(5, 2, 4, { octave: -2 })] },
      {
        marks: ['f'],
        R: [rh(5, 4, 0.5, { accent: true }), rh(5, 4, 0.25), rh(6, 5, 0.25), rh(5, 4), rh(3, 2), rh(4, 3)],
        L: [lh(1, 5, 2, { octave: -2 }), lh(5, 2, 1, { octave: -2 }), lh(1, 5, 1, { octave: -2 })],
      },
      {
        R: [rh(3, 2), rh(4, 3, 0.5), rh(5, 4, 0.5), rh(6, 5), rh(5, 4)],
        L: [lh(6, 3, 2, { octave: -2 }), lh(4, 1, 2, { octave: -2 })],
      },
      { R: [rh(6, 5), rh(5, 4), rh(4, 3), rh(3, 2)], L: [lh(5, 2, 2), lh(1, 5, 2)] },
      { marks: ['Ped.'], R: [rh(2, 1), rh(1, 1, 3)], L: [lh(1, 5, 4, { octave: -2 })] },
    ],
  },
  {
  id: 'lalaland-someone-in-the-crowd',
  title: 'Someone in the Crowd',
  subtitle: '爱乐之城 La La Land · 钢琴缩编 · E♭ 大调',
  source: 'NoteLens 识谱',
  key: 'Eb',
  timeSig: [4, 4],
  bpm: 130,
  clef: 'grand',
  note: '爱乐之城《人群中的某个人》钢琴缩编：E♭ 大调、4/4、♩=130。右手是三音和弦与单音旋律交替，左手前段柱式和弦、后段八分跑动；mf / f 与踏板 Ped. 按原谱标。由 NoteLens 识谱后转写，个别音可能与原谱有出入。',
  phrases: [{ name: '第 1 句', from: 0, to: 4 }, { name: '第 2 句', from: 4, to: 8 }, { name: '第 3 句', from: 8, to: 12 }, { name: '第 4 句', from: 12, to: 16 }],
  measures: [
    { R: [[{ degree: 4, len: 1 }, { degree: 6, len: 1 }], [{ degree: 4, len: 1 }, { degree: 6, len: 1 }], [{ degree: 4, len: 0.75 }, { degree: 6, len: 0.75 }], [{ degree: 5, len: 0.25, tie: true }, { degree: 7, len: 0.25, tie: true }], [{ degree: 5, len: 0.5 }, { degree: 7, len: 0.5 }], [{ degree: 6, len: 0.5 }, { degree: 1, len: 0.5, octave: 1 }]], L: [[{ degree: 4, len: 1, octave: -1 }, { degree: 1, len: 1 }], [{ degree: 4, len: 1, octave: -1 }, { degree: 1, len: 1 }], [{ degree: 4, len: 1, octave: -1 }, { degree: 1, len: 1 }], [{ degree: 4, len: 1, octave: -1 }, { degree: 1, len: 1 }]], marks: ['mf', 'Ped.'] },
    { R: [[{ degree: 5, len: 1 }, { degree: 7, len: 1 }], [{ degree: 5, len: 1 }, { degree: 7, len: 1 }], [{ degree: 5, len: 0.75 }, { degree: 7, len: 0.75 }], [{ degree: 6, len: 0.25, tie: true }, { degree: 1, len: 0.25, octave: 1, tie: true }], [{ degree: 6, len: 0.5 }, { degree: 1, len: 0.5, octave: 1 }], [{ degree: 5, len: 0.5 }, { degree: 2, len: 0.5, octave: 1 }, { degree: 7, len: 0.5 }]], L: [[{ degree: 5, len: 1, octave: -1 }, { degree: 2, len: 1 }], [{ degree: 5, len: 1, octave: -1 }, { degree: 2, len: 1 }], [{ degree: 5, len: 1, octave: -1 }, { degree: 2, len: 1 }], [{ degree: 5, len: 1, octave: -1 }, { degree: 2, len: 1 }]], marks: ['Ped.'] },
    { R: [[{ degree: 5, len: 1 }, { degree: 1, len: 1, octave: 1 }, { degree: 3, len: 1, octave: 1 }], [{ degree: 5, len: 1 }, { degree: 3, len: 1, octave: 1 }, { degree: 1, len: 1, octave: 1 }], [{ degree: 5, len: 0.75 }, { degree: 3, len: 0.75, octave: 1 }], [{ degree: 5, len: 0.25, tie: true }, { degree: 5, len: 0.25, octave: 1, tie: true }], [{ degree: 5, len: 0.5 }, { degree: 5, len: 0.5, octave: 1 }], [{ degree: 5, len: 0.5 }, { degree: 3, len: 0.5, octave: 1 }]], L: [[{ degree: 1, len: 1, octave: -1 }, { degree: 5, len: 1, octave: -1 }], [{ degree: 1, len: 1, octave: -1 }, { degree: 5, len: 1, octave: -1 }], [{ degree: 1, len: 1, octave: -1 }, { degree: 5, len: 1, octave: -1 }], [{ degree: 7, len: 1, octave: -2 }, { degree: 5, len: 1, octave: -1 }]], marks: ['Ped.'] },
    { R: [[{ degree: 3, len: 1 }, { degree: 1, len: 1, octave: 1 }], [{ degree: 3, len: 1 }, { degree: 1, len: 1, octave: 1 }], [{ degree: 3, len: 0.75 }, { degree: 1, len: 0.75, octave: 1 }], [{ degree: 3, len: 0.25, tie: true }, { degree: 3, len: 0.25, octave: 1, tie: true }], [{ degree: 3, len: 0.5 }, { degree: 3, len: 0.5, octave: 1 }], { degree: 1, len: 0.5, octave: 1 }], L: [[{ degree: 6, len: 1, octave: -2 }, { degree: 3, len: 1, octave: -1 }], [{ degree: 6, len: 1, octave: -2 }, { degree: 3, len: 1, octave: -1 }], [{ degree: 6, len: 1, octave: -2 }, { degree: 3, len: 1, octave: -1 }], [{ degree: 6, len: 1, octave: -2 }, { degree: 3, len: 1, octave: -1 }]], marks: ['Ped.'] },
    { R: [[{ degree: 4, len: 1 }, { degree: 6, len: 1 }], [{ degree: 4, len: 1 }, { degree: 6, len: 1 }], [{ degree: 4, len: 0.75 }, { degree: 6, len: 0.75 }], [{ degree: 5, len: 0.25, tie: true }, { degree: 7, len: 0.25, tie: true }], [{ degree: 5, len: 0.5 }, { degree: 7, len: 0.5 }], [{ degree: 6, len: 0.5 }, { degree: 1, len: 0.5, octave: 1 }]], L: [{ degree: 4, len: 0.5, octave: -2 }, { degree: 1, len: 0.5, octave: -1 }, { degree: 4, len: 0.5, octave: -1 }, { degree: 1, len: 0.5, octave: -1 }, { degree: 4, len: 0.5, octave: -2 }, { degree: 1, len: 0.5, octave: -1 }, { degree: 4, len: 0.5, octave: -1 }, { degree: 1, len: 0.5, octave: -1 }], marks: ['Ped.'] },
    { R: [[{ degree: 5, len: 1 }, { degree: 7, len: 1 }], [{ degree: 5, len: 1 }, { degree: 7, len: 1 }], [{ degree: 5, len: 0.75 }, { degree: 7, len: 0.75 }], [{ degree: 6, len: 0.25, tie: true }, { degree: 1, len: 0.25, octave: 1, tie: true }], [{ degree: 6, len: 0.5 }, { degree: 1, len: 0.5, octave: 1 }], [{ degree: 5, len: 0.5 }, { degree: 7, len: 0.5 }, { degree: 2, len: 0.5, octave: 1 }]], L: [{ degree: 5, len: 0.5, octave: -2 }, { degree: 2, len: 0.5, octave: -1 }, { degree: 5, len: 0.5, octave: -1 }, { degree: 2, len: 0.5, octave: -1 }, { degree: 5, len: 0.5, octave: -2 }, { degree: 2, len: 0.5, octave: -1 }, { degree: 5, len: 0.5, octave: -1 }, { degree: 2, len: 0.5, octave: -1 }], marks: ['Ped.'] },
    { R: [[{ degree: 5, len: 1 }, { degree: 3, len: 1, octave: 1 }, { degree: 1, len: 1, octave: 1 }], [{ degree: 5, len: 1 }, { degree: 3, len: 1, octave: 1 }, { degree: 1, len: 1, octave: 1 }], [{ degree: 5, len: 0.75 }, { degree: 3, len: 0.75, octave: 1 }], [{ degree: 5, len: 0.25, tie: true }, { degree: 5, len: 0.25, octave: 1, tie: true }], [{ degree: 5, len: 0.5 }, { degree: 5, len: 0.5, octave: 1 }], [{ degree: 5, len: 0.5 }, { degree: 3, len: 0.5, octave: 1 }]], L: [{ degree: 1, len: 0.5, octave: -2 }, { degree: 5, len: 0.5, octave: -2 }, { degree: 1, len: 0.5, octave: -1 }, { degree: 5, len: 0.5, octave: -2 }, { degree: 1, len: 0.5, octave: -2 }, { degree: 5, len: 0.5, octave: -2 }, { degree: 1, len: 0.5, octave: -1 }, { degree: 7, len: 0.5, octave: -3 }], marks: ['Ped.'] },
    { R: [[{ degree: 3, len: 1 }, { degree: 1, len: 1, octave: 1 }], [{ degree: 3, len: 1 }, { degree: 1, len: 1, octave: 1 }], [{ degree: 3, len: 0.75 }, { degree: 1, len: 0.75, octave: 1 }], [{ degree: 3, len: 0.25, tie: true }, { degree: 3, len: 0.25, octave: 1, tie: true }], [{ degree: 3, len: 0.5 }, { degree: 3, len: 0.5, octave: 1 }], { degree: 1, len: 0.5, octave: 1 }], L: [{ degree: 6, len: 0.5, octave: -3 }, { degree: 3, len: 0.5, octave: -2 }, { degree: 6, len: 0.5, octave: -2 }, { degree: 3, len: 0.5, octave: -2 }, { degree: 6, len: 0.5, octave: -3 }, { degree: 3, len: 0.5, octave: -2 }, { degree: 6, len: 0.5, octave: -2 }, { degree: 3, len: 0.5, octave: -2 }], marks: ['Ped.'] },
    { R: [{ degree: 4, len: 0.5, octave: -1 }, { degree: 6, len: 0.5, octave: -1, accent: true }, { degree: 1, len: 0.5 }, { degree: 1, len: 0.25 }, { degree: 4, len: 0.25, octave: -1 }, { degree: 4, len: 0.25, octave: -1 }, { degree: 4, len: 0.25, octave: -1 }, { degree: 6, len: 0.5, octave: -1 }, { degree: 1, len: 0.5 }, { degree: 1, len: 0.5 }], L: [[{ degree: 4, len: 0.5, octave: -3, accent: true }, { degree: 4, len: 0.5, octave: -2 }], { degree: 0, len: 0.5 }, { degree: 0, len: 1 }, { degree: 0, len: 1 }, { degree: 0, len: 0.5 }, [{ degree: 4, len: 0.5, octave: -3, accent: true }, { degree: 4, len: 0.5, octave: -2 }]] },
    { R: [{ degree: 5, len: 0.5, octave: -1 }, { degree: 7, len: 0.5, octave: -1 }, { degree: 2, len: 0.5 }, { degree: 2, len: 0.25 }, { degree: 5, len: 0.25, octave: -1, tie: true }, { degree: 5, len: 0.25, octave: -1 }, { degree: 7, len: 0.25, octave: -1 }, { degree: 2, len: 0.5 }, { degree: 5, len: 0.5 }, { degree: 4, len: 0.5 }], L: [[{ degree: 5, len: 0.5, octave: -3, accent: true }, { degree: 5, len: 0.5, octave: -2 }], { degree: 0, len: 0.5 }, { degree: 0, len: 1 }, { degree: 0, len: 1 }, { degree: 0, len: 0.5 }, [{ degree: 5, len: 0.5, octave: -3, accent: true }, { degree: 5, len: 0.5, octave: -2 }]] },
    { R: [{ degree: 3, len: 0.5 }, { degree: 1, len: 0.5, accent: true }, { degree: 6, len: 0.5, octave: -1 }, { degree: 6, len: 0.25, octave: -1 }, { degree: 3, len: 0.25, tie: true }, { degree: 3, len: 0.25 }, { degree: 3, len: 0.25 }, { degree: 1, len: 0.5 }, { degree: 6, len: 0.5, octave: -1 }, { degree: 6, len: 0.5, octave: -1 }], L: [[{ degree: 6, len: 0.5, octave: -3 }, { degree: 6, len: 0.5, octave: -2, accent: true }], { degree: 0, len: 0.5 }, { degree: 0, len: 1 }, { degree: 0, len: 1 }, { degree: 0, len: 0.5 }, [{ degree: 6, len: 0.5, octave: -3, accent: true }, { degree: 6, len: 0.5, octave: -2 }]] },
    { R: [{ degree: 7, len: 0.5, octave: -1 }, { degree: 5, len: 0.5, octave: -1 }, { degree: 3, len: 0.5, octave: -1 }, { degree: 3, len: 0.25, octave: -1 }, { degree: 7, len: 0.25, octave: -1, tie: true }, { degree: 7, len: 0.25, octave: -1 }, { degree: 7, len: 0.25, octave: -1 }, { degree: 5, len: 0.5, octave: -1 }, { degree: 3, len: 0.5, octave: -1 }, { degree: 3, len: 0.5, octave: -1 }], L: [[{ degree: 3, len: 0.5, octave: -3, accent: true }, { degree: 3, len: 0.5, octave: -2 }], { degree: 0, len: 0.5 }, { degree: 0, len: 1 }, { degree: 0, len: 2 }] },
    { R: [{ degree: 4, len: 0.5 }, { degree: 6, len: 0.5 }, { degree: 1, len: 0.5, octave: 1 }, { degree: 1, len: 0.25, octave: 1 }, { degree: 4, len: 0.25 }, { degree: 4, len: 0.25 }, { degree: 4, len: 0.25 }, { degree: 6, len: 0.5 }, { degree: 1, len: 0.5, octave: 1 }, { degree: 1, len: 0.5, octave: 1 }], L: [[{ degree: 4, len: 1, octave: -3 }, { degree: 4, len: 1, octave: -2 }], [{ degree: 4, len: 1, octave: -3 }, { degree: 4, len: 1, octave: -2 }], [{ degree: 4, len: 1, octave: -3 }, { degree: 4, len: 1, octave: -2 }], [{ degree: 4, len: 0.5, octave: -3 }, { degree: 4, len: 0.5, octave: -2 }], [{ degree: 4, len: 0.5, octave: -3, accent: true }, { degree: 4, len: 0.5, octave: -2 }]], marks: ['f'] },
    { R: [{ degree: 5, len: 0.5 }, { degree: 7, len: 0.5, accent: true }, { degree: 2, len: 0.5, octave: 1 }, { degree: 2, len: 0.25, octave: 1 }, { degree: 5, len: 0.25, tie: true }, { degree: 5, len: 0.25 }, { degree: 7, len: 0.25 }, { degree: 2, len: 0.5, octave: 1 }, { degree: 5, len: 0.5, octave: 1 }, { degree: 4, len: 0.5, octave: 1 }], L: [[{ degree: 5, len: 1, octave: -3 }, { degree: 5, len: 1, octave: -2 }], [{ degree: 5, len: 1, octave: -3 }, { degree: 5, len: 1, octave: -2 }], [{ degree: 5, len: 1, octave: -3 }, { degree: 5, len: 1, octave: -2 }], [{ degree: 5, len: 0.5, octave: -3 }, { degree: 5, len: 0.5, octave: -2 }], [{ degree: 5, len: 0.5, octave: -3, accent: true }, { degree: 5, len: 0.5, octave: -2 }]], marks: ['ff'] },
    { R: [{ degree: 3, len: 0.5, octave: 1 }, { degree: 1, len: 0.5, octave: 1 }, { degree: 6, len: 0.5 }, { degree: 6, len: 0.25 }, { degree: 3, len: 0.25, octave: 1, tie: true }, { degree: 3, len: 0.25, octave: 1 }, { degree: 3, len: 0.25, octave: 1 }, { degree: 1, len: 0.5, octave: 1 }, { degree: 6, len: 0.5 }, { degree: 6, len: 0.5 }], L: [[{ degree: 6, len: 1, octave: -3 }, { degree: 6, len: 1, octave: -2 }], [{ degree: 6, len: 1, octave: -3 }, { degree: 6, len: 1, octave: -2 }], [{ degree: 6, len: 1, octave: -3 }, { degree: 6, len: 1, octave: -2 }], [{ degree: 6, len: 0.5, octave: -3 }, { degree: 6, len: 0.5, octave: -2 }], [{ degree: 6, len: 0.5, octave: -3, accent: true }, { degree: 6, len: 0.5, octave: -2 }]], marks: ['p', 'mf'] },
    { R: [{ degree: 7, len: 0.5 }, { degree: 5, len: 0.5 }, { degree: 3, len: 0.5 }, { degree: 3, len: 0.25 }, { degree: 7, len: 0.25, tie: true }, { degree: 7, len: 0.25 }, { degree: 7, len: 0.25 }, { degree: 5, len: 0.5 }, { degree: 3, len: 1 }], L: [[{ degree: 3, len: 1, octave: -3 }, { degree: 3, len: 1, octave: -2 }], [{ degree: 3, len: 1, octave: -3 }, { degree: 3, len: 1, octave: -2 }], [{ degree: 3, len: 1, octave: -3 }, { degree: 3, len: 1, octave: -2 }], [{ degree: 3, len: 0.5, octave: -3 }, { degree: 3, len: 0.5, octave: -2 }], [{ degree: 3, len: 0.5, octave: -3 }, { degree: 3, len: 0.5, octave: -2, accent: true }]] }
  ],
}
];

export const PRACTICE_SCORE_DEFAULT_IDS = PRACTICE_SCORE_DEFAULTS.map((s) => s.id!);
