// 五线谱读谱进阶：谱号、调号、拍号、附点、休止符。
// 这些页面共用 StaffSVG 的同一套坐标，只是把「符号」也变成数据。
import type { DemoNote, DemoStep, QuestionSpec } from '../types';
import { note } from './helpers';

const sn = (midi: number, role: string, staffStep?: number): DemoNote =>
  staffStep === undefined ? note(midi, role) : { ...note(midi, role), staffStep };

const at = (
  label: string,
  detail: string,
  midi: number,
  role: string,
  staffStep?: number,
  value: DemoStep['staffValue'] = 'whole',
): DemoStep => ({
  label,
  detail,
  notes: [sn(midi, role, staffStep)],
  staffValue: value,
  duration: 950,
});

export const staffReadingQuestions: QuestionSpec[] = [
  {
    slug: 'staff-clefs',
    scenarioOf: 'scenario-key-chain',
    prompt: '高音谱号为什么叫 G 谱号，低音谱号为什么叫 F 谱号？',
    hint: '看谱号自己「圈住」或「夹住」的是哪一条线。',
    tags: ['五线谱', '基础'],
    visual: 'staff',
    staff: { clef: 'grand', legend: '两个谱号各自圈住 / 夹住一条线：G4 与 F3 就是它们名字的来源。' },
    intro:
      '谱号不是装饰，它是五线谱的坐标原点：先定下某一条线代表哪个音，其余线间才能依次数出来。高音谱号的螺旋中心圈住第二线，这条线就是 G4，所以它叫 G 谱号；低音谱号的两个点夹住第四线，这条线是 F3，所以它叫 F 谱号。',
    steps: [
      { ...at('G4 · 高音谱表第二线', '螺旋中心圈住第二线：这就是 G4，高音谱号名字的来源。', 67, 'G4'), staffClef: 'treble' },
      { ...at('F3 · 低音谱表第四线', '两个点夹住第四线：这就是 F3，低音谱号名字的来源。', 53, 'F3'), staffClef: 'bass' },
    ],
    facts: [
      '高音谱号（G clef）的圈心落在第二线 = G4；低音谱号（F clef）的两点夹住第四线 = F3。',
      '先认定位音，再按「线—间—线—间」向上或向下数，就能读出整张谱。',
      '同一个位置（比如第二线）在高音谱号是 G，在低音谱号是 B，音名完全不同。',
      '谱号每行开头都要写；换谱号等于换坐标原点，不是换调。',
    ],
  },
  {
    slug: 'staff-key-signature',
    scenarioOf: 'scenario-key-chain',
    prompt: '调号里的一串升号，为什么总是从 F 开始？',
    hint: '升号有固定顺序：F C G D A E B；降号正好倒过来。',
    tags: ['五线谱', '调性', '基础'],
    visual: 'staff',
    staff: { clef: 'treble', keySig: { type: 'sharp', count: 2 } },
    intro:
      '调号写在谱号后面，告诉你这首曲子里哪些音要固定升降。升号按「F C G D A E B」的顺序增加，降号按相反顺序；D 大调有两个升号，就是 F♯ 和 C♯。它们不是临时记号，而是每一行开头都生效。',
    steps: [
      at('F♯5 · 第一个升号', '升号顺序的第一个永远是 F：D 大调里所有 F 都升半音。', 78, 'F♯5', 8),
      at('C♯5 · 第二个升号', '第二个是 C：两个升号就是 F♯ + C♯。', 73, 'C♯5', 5),
      at('D5 · 调号的主人', 'D 大调的主音 D；调号只规定升降，不规定你弹哪个八度。', 74, 'D5', 6),
    ],
    facts: [
      '升号顺序 F C G D A E B 就是沿五度圈一路上行：F→C→G→D→A→E→B，所以第一个永远是 F。',
      'G 大调 1 个升号、D 大调 2 个、A 大调 3 个；降号调从 F 大调 1 个降号开始。',
      '调号对同名音的所有八度生效：写了 F♯，所有 F 都升。',
      '调号里已经升降过的音，谱面上不再重复写临时记号。',
    ],
  },
  {
    slug: 'staff-time-signature',
    prompt: '4/4 的上下两个 4，分别代表什么？',
    hint: '上数管每小节几拍，下数管一拍有多长。',
    tags: ['五线谱', '节奏', '基础'],
    visual: 'staff',
    staff: { clef: 'treble', timeSig: [4, 4], barlines: [4] },
    intro:
      '拍号写在调号后面，像分数但不要读成「四分之四」。上面的数说每小节有几拍，下面的数说以几分音符为一拍：4/4 就是每小节 4 拍、每拍一个四分音符；3/4 是每小节 3 拍，圆舞曲常用；6/8 是每小节 6 个八分音符。',
    steps: [
      at('第 1 拍 · C5', '第一拍通常最强，是这一小节的重心。', 72, 'C5', 5, 'quarter'),
      at('第 2 拍 · D5', '第二拍弱；跟着数「2」。', 74, 'D5', 6, 'quarter'),
      at('第 3 拍 · E5', '第三拍是次强拍，4/4 的第二个支点。', 76, 'E5', 7, 'quarter'),
      at('第 4 拍 · F5', '第四拍弱，走完这条小节线就进入下一小节。', 77, 'F5', 8, 'quarter'),
    ],
    facts: [
      '4/4 = 每小节 4 个四分音符，强弱规律是「强—弱—次强—弱」。',
      '3/4 = 每小节 3 个四分音符，强弱是「强—弱—弱」，圆舞曲的感觉。',
      '6/8 = 每小节 6 个八分音符，通常按两组三拍来感觉。',
      '拍号只规定怎么数拍子，不改变音高；换拍号不等于换调。',
    ],
  },
  {
    slug: 'staff-dotted-notes',
    prompt: '音符右边多一个点，时值到底加多少？',
    hint: '附点加的是「原时值的一半」，不是固定半拍。',
    tags: ['五线谱', '节奏', '基础'],
    visual: 'staff',
    staff: { clef: 'treble' },
    intro:
      '附点写在符头右边，作用只有一个：把原时值再加一半。附点二分 = 2 + 1 = 3 拍，附点四分 = 1 + 0.5 = 1.5 拍，附点八分 = 0.5 + 0.25 = 0.75 拍。它从不改变音高。',
    steps: [
      { label: '附点二分 · 3 拍', detail: '空心符头 + 符干，右边一个点：2 拍再加 1 拍。', notes: [sn(72, 'C5')], staffValue: 'half', dotted: true, duration: 1200 },
      { label: '附点四分 · 1.5 拍', detail: '最常用的附点：1 拍再加半拍。', notes: [sn(72, 'C5')], staffValue: 'quarter', dotted: true, duration: 900 },
      { label: '附点八分 · 0.75 拍', detail: '八分音符再加它的一半，常见于切分与跳跃节奏。', notes: [sn(72, 'C5')], staffValue: 'eighth', dotted: true, duration: 700 },
    ],
    facts: [
      '附点 = 原时值 × 1.5：附点二分 3 拍、附点四分 1.5 拍、附点八分 0.75 拍。',
      '附点永远写在符头右边；写两个点就是再加一次「一半的一半」。',
      '附点只改时值，不改音高：这三步在钢琴上都是同一个 C5。',
      '附点常和切分、跳跃节奏一起出现，是「长短不均」最直接的写法。',
    ],
  },
  {
    slug: 'staff-rests',
    prompt: '音乐停下来的时候，谱面上写的是什么？',
    hint: '休止符也是音符：它占时值，只是不发声。',
    tags: ['五线谱', '节奏', '基础'],
    visual: 'staff',
    staff: { clef: 'treble' },
    intro:
      '不是每个位置都要发声。休止符表示「这里安静」，但它和音符一样占拍子：全休止 4 拍、二分休止 2 拍、四分休止 1 拍、八分休止半拍。全休止挂在第四线下面，二分休止坐在第三线上，四分和八分休止写在中间。',
    steps: [
      { label: '全休止 · 4 拍', detail: '挂在第四线下面的小方块：整小节都安静。', notes: [], rest: 'whole', duration: 1100 },
      { label: '二分休止 · 2 拍', detail: '坐在第三线上的小方块：方向与全休止相反。', notes: [], rest: 'half', duration: 900 },
      { label: '四分休止 · 1 拍', detail: '中间那条折线：安静一拍。', notes: [], rest: 'quarter', duration: 700 },
      { label: '八分休止 · 半拍', detail: '带小圆点的斜线：安静半拍。', notes: [], rest: 'eighth', duration: 550 },
    ],
    facts: [
      '全休止 4 拍、二分休止 2 拍、四分休止 1 拍、八分休止 0.5 拍。',
      '全休止挂在第四线下，二分休止坐在第三线上，方向别记反。',
      '休止符占时值，所以小节里的拍子仍然要对齐。',
      '整小节休止常用全休止符表示，不管拍号是几几拍。',
    ],
  },
];
