---
title: "加一份练习谱"
kicker: "08 · 跟手练习"
summary: "练习谱也是 JSON：agent 用 score save 落盘，或在曲目库页粘贴导入。"
---

# 加一份练习谱

跟手练习的谱子也是数据：agent 用 `score save --file` 落盘，或在曲目库页右上角「＋ 导入练习谱」粘贴 JSON。落盘后进 `#/music-practice` 点卡片开练，或直接 `#/music-practice/<id>`。

```json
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
```

## 字段

- 一个音：`degree` 简谱级数（`0` = 休止）、`len` 时值（四分 = 1）、`accidental` 临时记号、`octave` 八度、`finger` 指法。
- 记号：`tie: true` 延音线、`accent: true` 重音、小节里 `marks: ['mf', 'Ped.']`。
- **双手谱**：`clef: 'grand'` + 小节写成 `{ R, L }`；两个声部各自累加时值，页面按同一拍自动对齐。
- 时值对不上拍号不会拒绝落盘，只会在返回值里给 `warnings`。
