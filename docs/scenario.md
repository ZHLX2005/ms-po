---
title: "用场景组合知识点"
kicker: "06 · 组合式条目"
summary: "一个知识点 = 一道场景题；块是预设组件，新增内容只加数据。"
---

# 用场景组合知识点

单题解决「一个概念」，场景解决「一串概念怎么串起来」。场景题也是 `QuestionSpec`，只是 `visual: 'scenario'`，并带一份 `scenario.blocks`：

```ts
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
      { kind: 'keyRecognition', kicker: '03 · 手把手识别', title: '只看调号，怎么数出主音' },
      { kind: 'clef', kicker: '04 · 谱号是坐标原点', title: '高音谱号（G clef）与低音谱号（F clef）' },
      { kind: 'staffRead', kicker: '05 · 线间 → 琴键', title: '同一个位置，在两套谱号里是不同音' },
      { kind: 'keyQuiz', kicker: '06 · 反过来练', title: '只给谱号和调号，点出主音' },
      { kind: 'links', kicker: '07 · 继续深入', title: '把其中任何一段拆开看', items: [{ slug: 'staff-key-signature' }] },
    ],
  },
}
```

## 内置块

| kind | 作用 |
| --- | --- |
| `prose` | Markdown 正文，支持 <Note m="60" /> 音名按钮 |
| `keySig` | 15 个调号地图（谱面 + 七个音级 + 钢琴批注） |
| `keyRecognition` | 调号识别四步舞台：数类型数量 → 定位关键记号 → 钢琴推主音 → 读调名，含 1 升 / 1 降对比 |
| `clef` | 高音 / 低音谱号概念卡与可点音名 |
| `staffRead` | 线间 ↔ 琴键快速映射 |
| `transpose` | 移调舞台：12 个调一行，`mode: 'melody'` 看级数不动，`mode: 'cadence'` 听 I–IV–V–I 换调 |
| `fifths` | 五度圈舞台：15 个调一格一格走，谱面上新加的那个记号点亮，七个音名格同步标级数 |
| `semitones` | 半音阶梯：从 C 往上 12 档，音高连续递增，调号数 0 5 2 3… 跳着变 |
| `keyQuiz` | 随机调号识别：只看调号，在钢琴上点主音 |
| `scoreAnatomy` | 谱面解剖：真谱按原图像素坐标重画，每个符号一枚编号批注，点卡只亮这一族 |
| `roll` | 引用一道单题的卷帘舞台（`slug`），适合和弦叠加 |
| `compare` | 引用一道单题的 A/B 对比卡（`slug`），适合大小三和弦 |
| `links` | 关联的单题深链 |

两道上线的例子：调号场景用 `prose → keySig → keyRecognition → clef → staffRead → keyQuiz → links`；和弦场景用
`prose → compare → roll → roll → compare → links`，其中 compare / roll 只写单题 slug。

组合新知识点不需要写页面：在 `questions/` 下新建一份 `scenario-*.ts`（或加到 `scenarios.ts`），按顺序列块，再到 `questions/registry.ts` 登记即可；`fifths`、`keyRecognition` 等块都是现成组件，只改数据。
