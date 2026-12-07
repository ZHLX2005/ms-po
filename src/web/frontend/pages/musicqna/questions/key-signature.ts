// 调号总览：调号是什么、音名与唱名的分工、15 个调号的完整表、以及从调号反推主音的方法。
// 这道题不靠「步骤动画」，而靠一张可点的表：选一个调，五线谱、钢琴与解释同时换。
import type { QuestionSpec } from '../types';
import { note } from './helpers';

const keyNote = (midi: number, label: string, staffStep: number) => ({
  ...note(midi, label, 'tone'),
  label,
  staffStep,
});

export const keySignatureQuestions: QuestionSpec[] = [
  {
    slug: 'key-signature-atlas',
    prompt: '谱号后面那一串升号 / 降号，到底在管什么？',
    hint: '它叫调号：一开口就把整首曲子的七个音级定死。点表里任意一个调，看它在五线谱和钢琴上怎么落。',
    tags: ['调性', '五线谱', '基础'],
    visual: 'keySig',
    scenarioOf: 'scenario-key-chain',
    intro:
      '调号是谱号后面那串固定的升号 / 降号：它给整首曲子定下七个音级——写了几升几降，所有八度里的同名音都跟着升降，直到下一套调号出现。音名（C D E F G A B）是键的名字，永远不变；唱名（do re mi…）是音级的位置，跟着主音走，换个调角色就变。下面 15 个调号按五度圈排开，点哪个听哪个。',
    steps: [],
    facts: [
      '调号只做一件事：给整首曲子固定七个音级。写了 F♯，所有八度的 F 都升，不用每处再写临时记号。',
      '音名是键的名字（C D E F G A B），唱名是音级位置（do re mi fa sol la si）；首调唱名里 do 永远等于当前调的主音。',
      '升号顺序固定 F C G D A E B，降号顺序正好倒过来 B E A D G C F——所以调号永远从 F♯ 或 B♭ 开始，不会乱。',
      '识别：升号调看最后一个升号，往上半音就是主音；降号调看倒数第二个降号（只有 1 个降号时直接记 F 大调）。',
      '理论上一共 15 个调号（7 个降号 + 0 + 7 个升号），但钢琴只有 12 个键位：C♯/D♭、F♯/G♭、C♭/B 是等音，听起来是同一个调。',
      '关系小调与大调共用一套调号：小调主音在大调主音下方小三度，所以 E♭ 大调与 C 小调都是 3 个降号。',
    ],
  },
  {
    slug: 'key-signature-apply',
    prompt: '调号会让后面所有 B 都变成 B♭ 吗？',
    hint: '调号是整首曲子的「默认升降表」：先按谱号读出音名，再只对调号里列出的音名升降；所有八度都生效。',
    tags: ['调性', '五线谱', '基础'],
    visual: 'staff',
    scenarioOf: 'scenario-key-chain',
    staff: {
      clef: 'treble',
      keySig: { type: 'flat', count: 3 },
      legend: 'E♭ 大调：3 个降号 B♭ E♭ A♭。谱面上的 B / E / A 都要降，F / C / D 不变。',
    },
    intro:
      'E♭ 大调有三个降号：B♭、E♭、A♭。它像一张贴在整首曲子上的「默认升降表」——谱面位置照常按谱号读，读到 B 就是 B 的位置，但所有八度里的 B 都要按 B♭ 黑键；E 和 A 同理。调号里没有的 F / C / D 仍然是白键。所以「后面的 B 都是 B♭」基本对，但要补两句：只作用于调号列出的音名，而且临时还原号可以在本小节把某个音改回来。',
    steps: [
      {
        label: 'B♭4 · 谱面写 B',
        detail: '调号里有 B♭：所有八度的 B 都降半音，这个写在 B 线上的音要按 B♭ 黑键。',
        notes: [keyNote(70, 'B♭4', 4)],
        staffValue: 'whole',
        duration: 1000,
      },
      {
        label: 'E♭5 · 谱面写 E',
        detail: '调号里也有 E♭：E 的位置不变，实际音高降半音。',
        notes: [keyNote(75, 'E♭5', 7)],
        staffValue: 'whole',
        duration: 1000,
      },
      {
        label: 'A♭4 · 谱面写 A',
        detail: '第三个降号是 A♭；同样作用于所有八度的 A。',
        notes: [keyNote(68, 'A♭4', 3)],
        staffValue: 'whole',
        duration: 1000,
      },
      {
        label: 'F4 · 调号里没有 F',
        detail: 'F 不在三个降号里，所以仍是白键 F，不需要降。',
        notes: [keyNote(65, 'F4', 1)],
        staffValue: 'whole',
        duration: 1000,
      },
      {
        label: 'C5 · 仍是白键',
        detail: '调号里没有 C，照谱面位置直接弹白键。',
        notes: [keyNote(72, 'C5', 5)],
        staffValue: 'whole',
        duration: 1000,
      },
      {
        label: 'D5 · 仍是白键',
        detail: 'D 也不在三个降号里，仍是白键。',
        notes: [keyNote(74, 'D5', 6)],
        staffValue: 'whole',
        duration: 1000,
      },
      {
        label: 'B♮4 · 临时还原号',
        detail: '如果这一小节写了 ♮，这个 B 临时还原；其它 B 仍按调号降。临时记号只管本小节。',
        notes: [keyNote(71, 'B♮4', 4)],
        staffValue: 'whole',
        accidental: '♮',
        duration: 1100,
      },
    ],
    facts: [
      '调号是整首曲子的默认升降表：只对调号里列出的音名生效，所有八度都生效，直到下一套调号。',
      '谱面位置照常读：谱号 + 线间决定音名；调号再决定这个音名实际升 / 降半音。',
      '「后面的 B 都是 B♭」对含 B♭ 的调号成立；但不是所有音都降——E♭ 大调里 F / C / D 仍是白键。',
      '临时记号（♮ / ♯ / ♭）可以在本小节覆盖调号；换调号后旧调号失效。',
      '关系小调共用同一套调号：E♭ 大调与 C 小调都是 3 个降号。',
    ],
  },
];
