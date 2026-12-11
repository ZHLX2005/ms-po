// Cookbook 的文档数据。目录结构与正文都在这里，文档组件只负责渲染。
//
// 表格不是手抄的：五线谱位置表和 15 个调号表都由 components/theory 的纯函数生成，
// 理论数据一改，文档跟着改，不会出现「代码里是 F♯、文档里写成 G♭」。
import { midiOfStep, stepLabel } from '../../../components/theory/staff';
import { KEY_TABLE, degreeCells, keySigText, tonicLabel } from '../../../components/theory/keytable';
import type { DocNode } from './types';

/** 五线谱位置表：第 10 步到 -2 步，在两套谱号里的音。 */
function staffTable(): string {
  const rows = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, -1, -2]
    .map((step) => {
      const treble = midiOfStep(step, 'treble');
      const bass = midiOfStep(step, 'bass');
      const pos = step % 2 === 0 ? '**' + stepLabel(step) + '**' : stepLabel(step);
      return `| ${pos} | {{note:${treble}}} | {{note:${bass}}} |`;
    })
    .join('\n');
  return `| 位置 | 高音谱表（G clef） | 低音谱表（F clef） |\n| --- | --- | --- |\n${rows}`;
}

/** 15 个调号总表：升降号、关系小调、主音键、七个音级。 */
function keyTable(): string {
  const rows = KEY_TABLE.map((row) => {
    const degrees = degreeCells(row)
      .map((cell) => (cell.degree === 1 ? `**${cell.name}**` : cell.name))
      .join(' ');
    const sig = row.type === 'none' ? '没有升降号' : `${row.count} 个${row.type === 'sharp' ? '升号' : '降号'}（${keySigText(row).replace(/^.*（|）$/g, '')}）`;
    return `| **${row.name}** | ${sig} | ${row.minor} | {{note:${60 + row.pc}:${tonicLabel(row)}}} | ${degrees} |`;
  });
  return `| 调号 | 升降号 | 关系小调 | 主音 | 七个音级 |\n| --- | --- | --- | --- | --- |\n${rows.join('\n')}`;
}

export const COOKBOOK_DOCS: DocNode[] = [
  {
    id: 'start',
    title: '开始使用',
    children: [
      {
        id: 'keys',
        title: '键盘与钢琴',
        kicker: '01 · 三分钟上手',
        summary: '主行 12 个键、邻键、Shift、鼠标滑奏，以及钢琴坞的高度与音量。',
        md: `主行 12 个键对应一个八度，从 {{note:60}} 开始：

{{kbd:z}} {{kbd:s}} {{kbd:x}} {{kbd:d}} {{kbd:c}} {{kbd:v}} {{kbd:g}} {{kbd:b}} {{kbd:h}} {{kbd:n}} {{kbd:j}} {{kbd:m}}

按住 {{kbd:Shift}} 再按同一个键，得到它上方最近的键（黑键优先）。

## 键盘只是备用通道

- 有真琴就直接弹，程序照样识别；键位 UI 沉在 \`#/music-keys\`（右上角 ⚙ 进入）。
- 邻键 {{kbd:,}} 是 B3，{{kbd:.}} 是 C♯4；\`#/music-keys\` 可以改基音、12 个映射和两个邻键。
- 鼠标 / 触摸可以直接滑奏；窗口失焦会自动松开所有按下的键。
- 输入框聚焦时不会抢键；{{kbd:Ctrl}} / {{kbd:Cmd}} / {{kbd:Alt}} 组合键也会让路。

## 钢琴坞

- 钢琴上方的拖拽线可以改高度，范围 190px–56vh，刷新后保留。
- 音量、音色、下落音符开关都在钢琴坞右侧；练习页与知识问答共用同一台合成器。
- 浏览器要求先有一次用户手势才能发声：点一下页面或钢琴再播放。`,
      },
      {
        id: 'sound',
        title: '声音与音色',
        kicker: '02 · 零采样合成',
        summary: '谐波加法 + ADSR，为什么同一个键换音色像换了一件乐器。',
        md: `所有声音都由 \`components/piano/synth.ts\` 用 Web Audio 实时合成，不下载任何音频采样。

## 一个音色 = 一组谐波 + 一条包络

- **谐波**决定「亮不亮」：基频上叠哪些 2×、3× 泛音，音色就从圆润变成尖锐。
- **ADSR** 决定「怎么起、怎么落」：Attack 起音、Decay 衰减、Sustain 持续、Release 释放。
- 钢琴的起音很短、衰减很长；弦乐的起音慢、持续平；拨弦几乎没有持续。

## 为什么同一个键听起来不同

同一个 MIDI 音高，换的是合成配方，不是音高。去「音色」类题目里对比同一音的波形与包络，再回到钢琴上盲听，差异会非常直接。`,
      },
    ],
  },
  {
    id: 'staff',
    title: '五线谱',
    children: [
      {
        id: 'staff-clefs',
        title: '谱表与谱号',
        kicker: '03 · 谱面基础',
        summary: '线间坐标、G / F / C 谱号、加线，以及一张「位置 ↔ 琴键」对照表。',
        md: `同一个「第几线 / 第几间」，在两套谱号里是完全不同的音。下表按谱面从上到下排列，点音名即可试听。

${staffTable()}

## 谱号是坐标原点

- 高音谱号（G clef）的螺旋中心圈住第二线，这条线就是 G4，所以它叫 G 谱号。
- 低音谱号（F clef）的两个点夹住第四线，这条线是 F3，所以它叫 F 谱号。
- 中音谱号（C clef）的尖端指向第三线，这条线是 C4；中提琴常用。
- 大谱表（grand staff）把高音与低音两行用大括号连起来，钢琴谱就是它。

## 读谱五步

1. **看谱号**：定底线是谁——高音谱表 E4，低音谱表 G2。
2. **数位置**：线—间—线—间，每步一个自然音；加线只是坐标的延长。
3. **看调号**：升号 F C G D A E B，降号反过来；调号里的音整行生效。
4. **看拍号**：上数每小节几拍，下数几分音符为一拍。
5. **看附点 / 休止**：附点把原时值再加一半；休止符占拍子，但不发声。

## 三条速记

- 高音谱表五线：E4 G4 B4 D5 F5；四间：F4 A4 C5 E5。
- 低音谱表五线：G2 B2 D3 F3 A3；四间：A2 C3 E3 G3。
- 下加一线 = C4（高音）；低音谱表的上加一线也是 C4。`,
      },
      {
        id: 'key-signature',
        title: '调号',
        kicker: '04 · 唱名与音名',
        summary: '调号是什么、音名和唱名怎么分工、15 个调号怎么认。',
        children: [
          {
            id: 'key-signature-basics',
            title: '调号是什么',
            kicker: '04 · 概念',
            summary: '谱号后那串升 / 降号，一开口就把整首曲子的七个音级定死。',
            md: `谱号后面那一串升号或降号，就是**调号**。它只做一件事：给整首曲子固定七个音级——写了几升几降，所有八度里的同名音都要跟着升 / 降，直到下一套调号出现。

## 音名与唱名不是一回事

- **音名**是键的名字：C D E F G A B，固定不变。
- **唱名**是音级的位置：do re mi fa sol la si，跟着主音走。
- 首调唱名里，do 永远等于当前调的主音。同一个键，在 C 大调里唱 do，在 E♭ 大调里可能唱 la。

## 升号与降号的固定顺序

升号永远按 **F C G D A E B** 增加，降号按 **B E A D G C F**（正好倒过来）。所以调号永远从 F♯ 或 B♭ 开始，不会乱序。

## 怎么从调号反推主音

- **升号调**：看最后一个升号，往上半音就是主音。F♯ → G，C♯ → D。
- **降号调**：看倒数第二个降号就是主音；只有 1 个降号时直接记 F 大调。

去 \`#/musicqna/scenario-key-chain\` 场景里可以点着 15 个调号，一边看谱面、一边听七个音级。`,
          },
          {
            id: 'key-signature-table',
            title: '15 个调号全表',
            kicker: '05 · 完整表',
            summary: '理论上一共 15 个调号；琴键只有 12 个，所以有三对等音调。',
            md: `理论上一共 **15 个调号**（7 个降号 + 0 + 7 个升号），但钢琴只有 12 个键位：

- C♯ / D♭ 是同一个键位、两套调号；
- F♯ / G♭ 同理；
- C♭ / B 同理。

所以「15 个调号」是谱面写法，「12 个调」是听觉上的键位。关系小调与大调共用一套调号：小调主音在大调主音下方小三度，E♭ 大调与 C 小调都是 3 个降号。

## 怎么读这张表

第一列是调号，第二列是它写在谱号后的升降号，第三列是关系小调，第四列是主音（点一下可以试听），最后一列是这个调的七个音级。

${keyTable()}

> 点表里的音名可以在钢琴上试听。升号调越往右升号越多，降号调越往左降号越多，中间是没有升降号的 C 大调。`,
          },
        ],
      },
    ],
  },
  {
    id: 'extend',
    title: '扩展这个工作台',
    children: [
      {
        id: 'scenario',
        title: '用场景组合知识点',
        kicker: '06 · 组合式条目',
        summary: '一个知识点 = 一道场景题；块是预设组件，新增内容只加数据。',
        md: `单题解决「一个概念」，场景解决「一串概念怎么串起来」。场景题也是 \`QuestionSpec\`，只是 \`visual: 'scenario'\`，并带一份 \`scenario.blocks\`：

\`\`\`ts
{
  slug: 'scenario-key-chain',
  prompt: '调号 · 五线谱 · 钢琴：谱号后面那串升降号，到底在管什么？',
  tags: ['场景', '调性', '五线谱', '基础'],
  visual: 'scenario',
  intro: '把调号、谱号与钢琴串成一条线。',
  steps: [],
  facts: ['调号固定整首曲子的七个音级。'],
  scenario: {
    blocks: [
      { kind: 'prose', kicker: '01 · 先回答你的问题', title: '它叫调号：一开口就把七个音级定死', md: '...' },
      { kind: 'keySig', kicker: '02 · 15 个调号全表', title: '理论上一共 15 个调号，琴键只有 12 个' },
      { kind: 'clef', kicker: '03 · 谱号是坐标原点', title: '高音谱号（G clef）与低音谱号（F clef）' },
      { kind: 'staffRead', kicker: '04 · 线间 → 琴键', title: '同一个位置，在两套谱号里是不同音' },
      { kind: 'keyQuiz', kicker: '05 · 反过来练', title: '只给谱号和调号，点出主音' },
      { kind: 'links', kicker: '06 · 继续深入', title: '把其中任何一段拆开看', items: [{ slug: 'staff-key-signature' }] },
    ],
  },
}
\`\`\`

## 内置块

| kind | 作用 |
| --- | --- |
| \`prose\` | Markdown 正文，支持 {{note:60}} 音名按钮 |
| \`keySig\` | 15 个调号地图（谱面 + 七个音级 + 钢琴批注） |
| \`clef\` | 高音 / 低音谱号概念卡与可点音名 |
| \`staffRead\` | 线间 ↔ 琴键快速映射 |
| \`transpose\` | 移调舞台：12 个调一行，\`mode: 'melody'\` 看级数不动，\`mode: 'cadence'\` 听 I–IV–V–I 换调 |
| \`fifths\` | 五度圈舞台：15 个调一格一格走，谱面上新加的那个记号点亮，七个音名格同步标级数 |
| \`semitones\` | 半音阶梯：从 C 往上 12 档，音高连续递增，调号数 0 5 2 3… 跳着变 |
| \`keyQuiz\` | 随机调号识别：只看调号，在钢琴上点主音 |
| \`scoreAnatomy\` | 谱面解剖：真谱按原图像素坐标重画，每个符号一枚编号批注，点卡只亮这一族 |
| \`roll\` | 引用一道单题的卷帘舞台（\`slug\`），适合和弦叠加 |
| \`compare\` | 引用一道单题的 A/B 对比卡（\`slug\`），适合大小三和弦 |
| \`links\` | 关联的单题深链 |

两道上线的例子：调号场景用 \`prose → keySig → clef → staffRead → keyQuiz → links\`；和弦场景用
\`prose → compare → roll → roll → compare → links\`，其中 compare / roll 只写单题 slug。

组合新知识点不需要写页面：在 \`questions/scenarios.ts\` 里加一道题、按顺序列块即可。`,
      },
      {
        id: 'add',
        title: '新增一道单题',
        kicker: '07 · 数据驱动',
        summary: '写一份 QuestionSpec 并登记，路由、搜索、标签过滤自动生效。',
        md: `题目只是数据：写一份 \`QuestionSpec\`，在 \`questions/registry.ts\` 登记，页面、搜索、标签过滤和深链会自动带上它。

\`\`\`ts
{
  slug: 'my-new-question',
  prompt: '为什么属七和弦要解决到主和弦？',
  tags: ['和弦', '调性'],
  visual: 'roll',            // roll | compare | grid | explain | wave | staff | staffMap | staffDrill | keySig | scenario
  intro: '三全音的张力需要一个落点。',
  steps: [
    { label: 'G7', notes: [{ midi: 55, role: 'R' }, { midi: 59, role: '3' },
      { midi: 62, role: '5' }, { midi: 65, role: '♭7' }], duration: 900 },
    { label: 'C', notes: [{ midi: 48, role: 'R' }, { midi: 52, role: '3' },
      { midi: 55, role: '5' }], duration: 900 },
  ],
  facts: ['B 与 F 的三全音向内 / 向外解决。'],
}
\`\`\`

## 约定

- 谱面题加 \`staff: { clef: 'treble' | 'bass' | 'grand' }\`；随机听写加 \`drill\`。
- 等音写法用 \`staffStep\` 指定线间位置，\`accidental\` 指定 ♯ / ♭。
- 所有答案最终都投影到钢琴：\`notes[].midi\` 是唯一必填的音高。
- \`keySig\` 是调号地图，不需要 \`steps\`；\`scenario\` 用块组合，也不走自动演示。`,
      },
      {
        id: 'score',
        title: '加一份练习谱',
        kicker: '08 · 跟手练习',
        summary: '练习谱也是 JSON：agent 用 score save 落盘，或在曲目库页粘贴导入。',
        md: `跟手练习的谱子也是数据：agent 用 \`score save --file\` 落盘，或在曲目库页右上角「＋ 导入练习谱」粘贴 JSON。落盘后进 \`#/music-practice\` 点卡片开练，或直接 \`#/music-practice/<id>\`。

\`\`\`json
{
  "id": "my-etude",
  "title": "我的练习曲",
  "key": "Eb",
  "timeSig": [4, 4],
  "bpm": 76,
  "clef": "grand",
  "measures": [
    {
      "R": [{ "degree": 3, "len": 0.25 }, { "degree": 4, "len": 0.25 },
            { "degree": 5, "len": 3.5, "tie": true }],
      "L": [{ "degree": 1, "len": 4 }],
      "marks": ["mf"]
    },
    { "R": [{ "degree": 5, "len": 4, "accent": true }],
      "L": [{ "degree": 1, "len": 2 }, { "degree": 5, "len": 2 }] }
  ]
}
\`\`\`

## 字段

- 一个音：\`degree\` 简谱级数（\`0\` = 休止）、\`len\` 时值（四分 = 1）、\`accidental\` 临时记号、\`octave\` 八度、\`finger\` 指法。
- 记号：\`tie: true\` 延音线、\`accent: true\` 重音、小节里 \`marks: ['mf', 'Ped.']\`。
- **双手谱**：\`clef: 'grand'\` + 小节写成 \`{ R, L }\`；两个声部各自累加时值，页面按同一拍自动对齐。
- 时值对不上拍号不会拒绝落盘，只会在返回值里给 \`warnings\`。`,
      },
    ],
  },
  {
    id: 'ops',
    title: '命令与排查',
    children: [
      {
        id: 'cli',
        title: 'CLI 与端口',
        kicker: '09 · 一条命令',
        summary: 'serve / health / routes / help，以及端口顺延与 dev 代理。',
        md: `\`\`\`bash
npx ms-po serve          # 默认 7654，自动开浏览器
npx ms-po serve --port 7660 --no-open
npx ms-po health --json  # 自检
npx ms-po routes --json  # 命令表（CLI ↔ HTTP）
npx ms-po help music     # 模块级帮助
\`\`\`

## 约定

- 端口被占时会自动顺延；\`serve\` 只复用「本项目」的面板，不会误连别的服务。
- 开发期：\`npm run dev\`，Vite 在 7655 代理到 7654。
- 每个面板按钮都有对应命令，agent 可加 \`--json\` 读取结构化结果。`,
      },
      {
        id: 'debug',
        title: '排查清单',
        kicker: '10 · 没声音 / 没高亮',
        summary: '没声音、键盘不响、谱面和琴键对不上时的最短检查路径。',
        md: `## 没声音

- 浏览器要求先有一次用户手势；点一下页面或钢琴再播放。
- 检查钢琴坞音量是否为 0、音色是否被切到极短释放。

## 键盘不响

- 检查焦点是否在输入框；\`#/music-keys\` 里确认基音与 12 个映射没有重复。
- 按住 Shift 的映射与主行映射冲突时，后写入的会覆盖前面的。

## 谱面和琴键对不上

- 先看谱号；低音谱表一线是 G2，不是 E4。
- 再确认调号：调号里的升降号整行生效，临时记号只管当前小节。

## 其他

- 高度不保存：隐私模式下 localStorage 会被禁用，属正常降级。
- 深链 404：\`#/musicqna/<slug>\` 的 slug 必须存在于题库，未知 slug 会回到问题库。
- 改完题库记得 \`npm test\`：lint、类型、构建、smoke 与单测一起过。`,
      },
    ],
  },
];