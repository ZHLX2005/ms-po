---
title: "新增一道单题"
kicker: "07 · 数据驱动"
summary: "写一份 QuestionSpec 并登记，路由、搜索、标签过滤自动生效。"
---

# 新增一道单题

题目只是数据：写一份 `QuestionSpec`，在 `questions/registry.ts` 登记，页面、搜索、标签过滤和深链会自动带上它。

```ts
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
```

## 约定

- 谱面题加 `staff: { clef: 'treble' | 'bass' | 'grand' }`；随机听写加 `drill`。
- 等音写法用 `staffStep` 指定线间位置，`accidental` 指定 ♯ / ♭。
- 所有答案最终都投影到钢琴：`notes[].midi` 是唯一必填的音高。
- `keySig` 是调号地图，不需要 `steps`；`scenario` 用块组合，也不走自动演示。
