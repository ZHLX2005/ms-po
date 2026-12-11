# ms-po 练习谱格式与换算规则

ms-po 的练习谱是**简谱级数**结构，不是 MIDI。导入 MusicXML 时由
`src/modules/music-practice/musicxml.ts` 负责换算；手工改 JSON 时也要按同样的规则。

## 顶层字段

```json
{
  "id": "lalaland-someone-in-the-crowd",
  "title": "Someone in the Crowd",
  "subtitle": "爱乐之城 La La Land · 钢琴缩编",
  "source": "NoteLens 识谱",
  "key": "Eb",
  "timeSig": [4, 4],
  "bpm": 130,
  "clef": "grand",
  "measures": [ ... ],
  "phrases": [{ "name": "第 1 句", "from": 0, "to": 4 }],
  "note": "给练习者看的一句话",
  "musicxml": "<原始 MusicXML 文本>"
}
```

- `key`：`C` / `G` / `F` / `Bb` / `Eb` / `Ab` / `Am`（小写 m = 自然小调）
- `clef`：`treble` / `bass` / `grand`（grand = 双手大谱表）
- `musicxml`：导入时保留的原始文件，导出时原样吐回（保真度最高）

## 小节的三种写法

```jsonc
// 1) 单声部：事件数组
{ "R": [ {"degree": 3, "len": 1} ] }

// 2) 单声部 + 声明小节长度（弱起 / 不完整小节）
{ "notes": [ ... ], "beats": 2, "marks": ["mf"] }

// 3) 双手谱：两个声部各自独立走时值
{ "R": [ ... ], "L": [ ... ], "beats": 4, "marks": ["f", "Ped."] }
```

`R` / `L` 里的时值**各自累加**，页面按「同一拍上的音合成一个事件」对齐——
右手八分、左手二分这种不齐的时值才能画对。

## 事件与音

一个事件 = 一个音，或同时发声的和弦（数组）：

```jsonc
{ "degree": 3, "len": 1 }                          // 单音
[{ "degree": 4, "len": 1 }, { "degree": 5, "len": 1 }]  // 和弦（同一拍）
```

音的字段：

| 字段 | 含义 |
| --- | --- |
| `degree` | **简谱级数 1–7**；0 = 休止 |
| `octave` | 八度层：0 = 主音那层，+1 高一层，-1 低一层 |
| `len` | 时值，以四分音符为 1 拍：4 全 / 2 二分 / 1 四分 / 0.5 八分 / 0.25 十六分 |
| `accidental` | 临时记号：-1 降 / +1 升（相对调内音级），调号已有的不用写 |
| `finger` | 指法 1–5 |
| `tie` | 延音线 |
| `accent` | 重音 > |
| `lyric` | 歌词 / 唱名 |

## 级数与八度怎么算（最容易错的地方）

`degree` 不是「音阶级数」，而是**从主音字母起、按字母递增的序号**：

| 主音 | degree | 对应字母 |
| --- | --- | --- |
| E♭ | 1 | E♭ |
| E♭ | 2 | F |
| E♭ | 3 | G |
| E♭ | 4 | A♭ |
| E♭ | 5 | B♭ |
| E♭ | 6 | C |
| E♭ | 7 | D |

`octave` 层**从主音那一层起算**：主音所在的那一层是 0，往上 +1、往下 -1。

于是：

- E♭ 大调里 **E♭4 = degree 1, octave 0**
- **F4 = degree 2, octave 0**
- **G4 = degree 3, octave 0**
- **C5 = degree 3, octave 0**（C 在字母序上排在 A 之后，天然高一层但仍是同一层）
- **E♭4 = degree 5, octave 0**
- **E♭3 = degree 5, octave -1**
- **A♭3 = degree 1, octave -1**

换算公式（`musicxml.ts` 里的实现）：

```
dia = 28 + 7 × (音名八度 − 4) + 字母序号(C=0 D=1 E=2 F=3 G=4 A=5 B=6)
rel = dia − (28 + 主音字母序号)
degree = ((rel mod 7) + 7) mod 7 + 1
octave = floor((rel − (degree − 1)) / 7)
```

**音高偏八度是最常见的错**：左右手用同一条 `degree` 时，手低的那个要加 `octave: -1`。

**换调号必须重算字母序**：`degree` 是「从主音字母起」的位置，不是绝对音高。
E♭ 大调的 `degree 1` 是 E♭，A♭ 大调的 `degree 1` 是 A♭ —— 同一份谱子换调号后，
**每个音的 degree 都要重算**（例如 A♭ 调的 `degree 3`（C）在 E♭ 调里是 `degree 6`，
且八度层也要跟着挪）。只改 `key` 字段不改音符，整首就错一个音阶。

## 双手谱的声部约定

大谱表（`clef: "grand"`）里：

- **voice 1 / staff 1 = 右手**（高音谱表）
- **voice 5 / staff 2 = 左手**（低音谱表）

这是 NoteLens 的输出约定，导入时按它分派 `R` / `L`。

## 校验规则

落盘时 ms-po 会自动体检并给 `warnings`：

- 每小节时值合计 ≠ 拍号算出的拍数（断谱 / 漏音）
- 同一和弦里各音时值不一致
- 分句区间越界或重叠

识别结果本身要核的项（升号个数、小节数、速度、逐音比对）见 SKILL.md 的「坑」与「跑完要确认的」。

## 这个格式表达不了的东西

- **只有一个全局 `key` 和一个全局 `bpm`**：中途转调、多段速度会被压平。转调段的音高仍对
  （靠 `accidental` 表示），但谱面上不会换成新的调号。
- **不解释 `octave-shift`**：8va 段按写下来的音高存，弹出来低八度。
- **踏板 / 力度 / 歌词**只有 `marks` 这类字符串标注，没有语义。


### musicxml-io 的字段名（导入映射的坑）

| 音乐概念 | musicxml-io AST 里 | 备注 |
| --- | --- | --- |
| 延音线 | `note.tie = { type: 'start' }`（**对象**） | 另有 `notations[].tied = { tiedType: 'start' }` |
| 重音 | `notations[].articulation === 'accent'` | |
| 和弦 | `note.chord === true` | 与前一个 note 同时发声 |
| 声部 | `note.voice` / `note.staff` | 大谱表：voice 1 = 右手，voice 5 = 左手 |

**`note.tie` 是对象，不是数组。** 读成 `note.ties` 会一个延音线都读不到——
整首谱的连音线全部消失，而且谱面看起来「正常」，只是少了连线，很难发现。

## 导出

```
GET /api/music-practice/scores/export-xml?id=<id>
```

有 `musicxml` 原件就原样返回（`original: true`）；没有就从练习谱结构生成一份等价的
MusicXML 4.0（`original: false`）。
