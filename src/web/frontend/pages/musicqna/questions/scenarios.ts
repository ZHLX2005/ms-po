// 组合式场景：调号 · 五线谱 · 钢琴。
//
// 单题把「调号是什么」「15 个调号」「谱号」拆成了好几页；这里按学习顺序串成一页：
// 先回答问题 → 摊开 15 个调号 → 认谱号坐标 → 线间映射 → 反过来做识别小测 → 深链。
// 块的顺序就是页面顺序，新增这块知识点只改数据。
import type { QuestionSpec } from '../types';

export const scenarioQuestions: QuestionSpec[] = [
  {
    slug: 'scenario-key-chain',
    prompt: '调号 · 五线谱 · 钢琴：谱号后面那串升降号，到底在管什么？',
    hint: '这是把「调号 → 15 个调 → 谱号坐标 → 线间识别 → 反推主音」串起来的一个场景；点上方区块可以直接跳。',
    tags: ['场景', '调性', '五线谱', '基础'],
    visual: 'scenario',
    intro:
      '这一页把调号、五线谱与钢琴串成一条线：先看调号是什么，再摊开 15 个调号，接着手把手走一遍识别步骤，最后反过来做识别小测。点上方区块可以直接跳。',
    steps: [],
    scenario: {
      blocks: [
        {
          kind: 'prose',
          kicker: '01 · 先回答你的问题',
          title: '它叫调号：一开口就把七个音级定死',
          md: `你看到的「谱号后面跟着几升几降」，就是**调号**。它只做一件事：规定这首曲子里哪些**音名**要固定升 / 降。

- **音名**是键的名字：C D E F G A B，固定不变。
- **唱名**是音级的位置：do re mi fa sol la si，跟着主音走。
- 同一个键 {{note:60}}，在 C 大调里唱 **do**，在 E♭ 大调里唱 **la**；键没动，位置变了。

| 对比 | 音名 | 唱名 |
| --- | --- | --- |
| 是什么 | 键的名字 | 音级的位置 |
| 会不会变 | 不变 | 跟着主音走 |
| 例子 | E♭ 大调里的 E♭ / F / G | 同一串音唱 do / re / mi |

所以「所有唱名都要升或降」这句话要反过来理解：调号先固定了七个音名的升降，唱名再按主音重新排位置。do 永远是当前调的主音，re 永远是上方大二度，依此类推。

升号永远按 **F C G D A E B** 增加，降号按 **B E A D G C F**（正好倒过来）——这就是为什么调号永远从 F♯ 或 B♭ 开始。`,
        },
        {
          kind: 'keySig',
          kicker: '02 · 15 个调号全表',
          title: '理论上一共 15 个调号，琴键只有 12 个',
          // 调号地图自带：谱面调号 + 七个音级 + 钢琴批注 + 识别规则
        },
        {
          kind: 'keyRecognition',
          kicker: '03 · 手把手识别',
          title: '只看调号，怎么数出主音',
        },
        {
          kind: 'clef',
          kicker: '04 · 谱号是坐标原点',
          title: '高音谱号（G clef）与低音谱号（F clef）',
        },
        {
          kind: 'staffRead',
          kicker: '05 · 线间 → 琴键',
          title: '同一个位置，在两套谱号里是不同音',
        },
        {
          kind: 'keyQuiz',
          kicker: '06 · 反过来练',
          title: '只给谱号和调号，点出主音',
          rounds: 5,
        },
        {
          kind: 'links',
          kicker: '07 · 继续深入',
          title: '把其中任何一段拆开看',
          items: [
            { slug: 'scenario-key-recognition', note: '调号识别专项：数 → 找 → 推 → 读四步' },
            { slug: 'scenario-key-order', note: '调号顺序专题：F C G D A E B / B E A D G C F 怎么来的' },
            { slug: 'staff-key-signature', note: '调号里的一串升号，为什么总从 F 开始？' },
            { slug: 'staff-clefs', note: '高音谱号为什么叫 G 谱号？' },
            { slug: 'fifth-circle', note: '五度圈：调号为什么按这个顺序长出来' },
            { slug: 'key-signature-atlas', note: '调号总览的单题版（同一张表）' },
            { slug: 'key-signature-apply', note: '调号怎么落到每一个 B / E / A 上' },
            { slug: 'staff-lines-and-spaces', note: '线间与加线的读法' },
          ],
        },
      ],
    },
    facts: [
      '调号 = 谱号后那串升 / 降号：它固定整首曲子的七个音级，不是临时记号。',
      '音名固定（C D E F G A B），唱名跟主音走（do re mi…）；do 永远等于当前调主音。',
      '升号顺序 F C G D A E B，降号顺序 B E A D G C F；调号永远从 F♯ 或 B♭ 开始。',
      '升号调看最后一个升号 + 半音；降号调看倒数第二个降号，只有 1 个降号时是 F 大调。',
      '理论上有 15 个调号，钢琴只有 12 个键位：C♯/D♭、F♯/G♭、C♭/B 是等音调。',
    ],
  },
  {
    slug: 'scenario-chord-stack',
    prompt: '和弦 · 音程 · 钢琴：三和弦怎么叠、转位为什么还是它、大小三和弦差在哪？',
    hint: '按「叠三度 → 只差一个键 → 转位 → 再加七度」的顺序看；每一块都引用现成的单题舞台，不重复造数据。',
    tags: ['场景', '和弦', '音程', '基础'],
    visual: 'scenario',
    intro:
      '这一页把三和弦、转位与七和弦串成一条线，舞台直接引用现成单题，不重复造数据。点上方区块可以直接跳。',
    steps: [],
    scenario: {
      blocks: [
        {
          kind: 'prose',
          kicker: '01 · 先立规矩',
          title: '三和弦 = 根音 + 三音 + 五音',
          md: `把三个音按**三度**叠起来，就是三和弦：

- **根音**（R）是和弦的名字来源：C 大三和弦的根音是 C。
- **三音**决定大 / 小：C 到 E 是大三度（4 个半音），C 到 E♭ 是小三度（3 个半音）。
- **五音**把框架撑满：C 到 G 是纯五度（7 个半音）。

所以「大三和弦」= 大三度 + 小三度，「小三和弦」= 小三度 + 大三度；两者只差中间那个音。`,
        },
        {
          kind: 'compare',
          kicker: '02 · 只差一个键',
          title: 'C 大三和弦 vs C 小三和弦',
          slug: 'major-vs-minor-chord',
        },
        {
          kind: 'roll',
          kicker: '03 · 叠起来',
          title: 'R、3、5 在琴键上的位置',
          slug: 'c-major-triad',
        },
        {
          kind: 'roll',
          kicker: '04 · 低音换了，和弦没换',
          title: '转位：为什么听起来还是同一个和弦',
          slug: 'chord-inversions',
        },
        {
          kind: 'compare',
          kicker: '05 · 再加一个七度',
          title: '三和弦 vs 七和弦：稳定与悬空',
          slug: 'triad-vs-seventh',
        },
        {
          kind: 'links',
          kicker: '06 · 继续深入',
          title: '把其中任何一段拆开看',
          items: [
            { slug: 'c-major-triad', note: 'C 大三和弦的 R、3、5 怎么叠' },
            { slug: 'chord-inversions', note: '转位之后为什么还是同一个和弦' },
            { slug: 'major-vs-minor-chord', note: '大三 vs 小三：只差一个键' },
            { slug: 'ii-v-i', note: 'ii–V–I 为什么最顺' },
            { slug: 'triad-vs-seventh', note: '加七度为什么变悬' },
            { slug: 'sus-vs-major', note: '三度换四度：挂留和弦' },
          ],
        },
      ],
    },
    facts: [
      '三和弦 = 根音 + 三音 + 五音，按三度叠起来；三音决定大 / 小。',
      '大三和弦 = 大三度 + 小三度；小三和弦 = 小三度 + 大三度，只差三音一个键。',
      '转位只换低音，和弦的根音与音级不变；听感变化来自低音与音程排列。',
      '七和弦在三和弦上再加一个七度，张力更强，通常需要解决。',
    ],
  },
];