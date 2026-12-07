// 调性问题：调号、关系大小调、五度圈。
import type { QuestionSpec } from '../types';
import { KEYS, keySigOf } from '../../../components/theory/theory';
import { C4, note, scaleStep, scaleStepSide, sideFromScale } from './helpers';

const G = keySigOf(7);
const C = keySigOf(0);

export const keyQuestions: QuestionSpec[] = [
  {
    slug: 'g-major-key-signature',
    prompt: 'G 大调为什么要把 F 升成 F♯，而 C 大调不用？',
    hint: 'A 侧 C 大调，B 侧 G 大调；看第 7 级的位置怎么移动。',
    tags: ['调性', '对比'],
    visual: 'compare',
    intro: '调号不是装饰：它把音阶的 7 个音固定到键上，换主音就要换一套「合法键」。',
    compare: [
      sideFromScale(C4, 'major', 'A · C 大调', [`调号：${C.accidentals}`, '7 级 B', '主音 C']),
      sideFromScale(67, 'major', 'B · G 大调（G4 起）', [`调号：${G.accidentals}`, '7 级 F♯', '主音 G']),
    ],
    steps: [
      scaleStepSide(C4, 'major', 'A · C 大调音阶', 'A'),
      scaleStepSide(67, 'major', 'B · G 大调音阶：7 级是 F♯', 'B'),
    ],
    facts: [
      `C 大调调号：${C.accidentals}；G 大调调号：${G.accidentals}。`,
      'G 大调把 F 升高半音，7 级才成为 B 的「导音」；不升就解决不到 G。',
      '谱号（treble / bass）只决定音名怎么写；调号才决定哪些音要升/降。',
    ],
  },
  {
    slug: 'relative-minor',
    prompt: 'C 大调和 A 小调为什么共用同一套琴键，却是两个调？',
    hint: '键位完全一样，区别在「主音」和重音落在哪里。',
    tags: ['调性', '对比'],
    visual: 'compare',
    intro: '关系大小调共享调号与音级集合，但主音不同，听觉上的「家」也不同。',
    compare: [
      sideFromScale(C4, 'major', 'A · C 大调', ['主音 C', '调号：无', '重心落在 C']),
      sideFromScale(57, 'naturalMinor', 'B · A 自然小调', ['主音 A', '调号：无', '重心落在 A']),
    ],
    steps: [
      scaleStepSide(C4, 'major', 'A · C 大调（C 起）', 'A'),
      scaleStepSide(57, 'naturalMinor', 'B · A 小调（A 起）', 'B'),
    ],
    facts: [
      'C 大调与 A 小调都只使用白键（无升降号），即「关系大小调」。',
      '同一套键，主音从 C 换到 A，和弦功能与旋律重心全部改变。',
      '关系小调的主音 = 大调主音下方小三度；C 下方小三度就是 A。',
    ],
  },
  {
    slug: 'fifth-circle',
    scenarioOf: 'scenario-key-chain',
    prompt: '沿五度圈走 C → G → D → A，每换一个调，琴上多了什么？',
    hint: '每一步只多一个升号；听主音越来越高，调号越来越「紧」。',
    tags: ['调性', '对比'],
    visual: 'roll',
    intro: '五度圈是调号的加法表：向右走一个纯五度，就多一个升号。',
    steps: [
      { ...scaleStep(C4, 'major', 'C 大调 · 0 个升号'), duration: 900 },
      { ...scaleStep(67, 'major', 'G 大调 · 1 个升号（F♯）'), duration: 900 },
      { ...scaleStep(62, 'major', 'D 大调 · 2 个升号（F♯ C♯）'), duration: 900 },
      { ...scaleStep(69, 'major', 'A 大调 · 3 个升号（F♯ C♯ G♯）'), duration: 900 },
    ],
    facts: [
      '相邻调只差一个升降号；C→G→D→A 是升号方向的连续四站。',
      '每站的主音相差 7 个半音（纯五度），所以叫五度圈。',
      `五度圈完整 12 站：${KEYS.map((k) => k.major).join(' → ')}。`,
    ],
  },
  {
    slug: 'clef-middle-c',
    prompt: '同一个中央 C，高音谱号和低音谱号为什么要画在不同位置？',
    hint: '两套谱号只是把五线谱的「坐标原点」换了；钢琴上仍是同一个 C4。',
    tags: ['调性', '基础', '五线谱'],
    visual: 'staff',
    staff: { clef: 'grand' },
    intro: '谱号决定五线谱的每条线代表哪个音。中央 C 不属于任何一条线，所以在两套谱号里都要「加线」。',
    steps: [
      {
        label: '高音谱表 · C4 在下加一线',
        detail: '高音谱表底线是 E4；向下一条加线才是 C4，钢琴上仍是同一个键。',
        notes: [note(C4, 'C4', 'root')],
        staffClef: 'treble',
        duration: 900,
      },
      {
        label: '低音谱表 · C4 在上加一线',
        detail: '低音谱表顶线是 A3；向上一条加线才是 C4，键位完全不动。',
        notes: [note(C4, 'C4', 'root')],
        staffClef: 'bass',
        duration: 900,
      },
    ],
    facts: [
      '高音谱号（G clef）以 G4 为定位音；低音谱号（F clef）以 F3 为定位音。',
      '同一个 C4，在高音谱表是下加一线，在低音谱表是上加一线：写法不同，音高相同。',
      '谱号不是调号：谱号决定「线代表哪个音」，调号决定「哪些音要升/降」。',
    ],
  },
];
