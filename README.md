# ms-po · 乐理学习工作台

[![npm](https://img.shields.io/npm/v/ms-po.svg)](https://www.npmjs.com/package/ms-po)
[![CI](https://github.com/ZHLX2005/ms-po/actions/workflows/ci.yml/badge.svg)](https://github.com/ZHLX2005/ms-po/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/ms-po.svg)](LICENSE)

一台 88 键钢琴是唯一的「舞台」。页面没有全局标题栏，也没有并列的功能模块：
**一道问题 = 一个页面 = 一段可自动播放的谱子**，谱子触发后直接投影到底部钢琴上，
配合键面标记、步进说明和辅助图解，把「听到的」与「看到的」绑在同一个 C4 上。

技术栈沿用 nx-nx 的 `server-cli-web` 骨架：React 19 + TypeScript + Vite；
后端 action 仍同时派生 CLI 与 HTTP，方便 agent 启动、检查与批量写入。

## 快速开始

不克隆仓库，直接从 npm 启动：

```bash
npx ms-po serve
```

默认打开 http://127.0.0.1:7654/#/music；端口被占会自动顺延，`--no-open` 可不开浏览器，
`--port 7660` 可换端口。

本地开发：

```bash
npm install
npm run build
npm run serve           # 等价 node bin/po.mjs serve，默认 7654
```

开发期（Vite 热更新 + 后端直跑源码，前端 7655 代理到 7654）：

```bash
npm run dev
```

全量校验：

```bash
npm test                # lint + typecheck + build + smoke + unit
```

## 一题一页

- `#/music`：进入第一题。
- `#/music/<slug>`：直接打开某个概念，可收藏、可分享、可后退。
- `#/music/cookbook`：一页纸速查（键盘、五线谱、加题、CLI、排查），音名可直接点响。
- `#/music/settings`：键盘绑定与钢琴设置。

左侧问题库支持关键词搜索与标签 filter（音阶 / 和弦 / 音程 / 节奏 / 调性 / 音色 /
对比 / 基础 / 五线谱 / 验证）。每道题的数据只描述「步骤 + 标记 + 文案」，页面共用同一套播放引擎：
自动逐步 `setMarks` + `playNote`，可暂停、重播、跳步；验证题把钢琴点击接管为作答。
新增一个问题只需要在 `questions/<子目录>.ts` 写一份 `QuestionSpec` 并在
`registry.ts` 登记，路由与 filter 会自动带上它，不需要新页面文件。

当前 34 题分布：

| 子目录 | 概念 |
| --- | --- |
| `scales.ts` | C 大调、大小调对比、多利亚调式 |
| `chords.ts` | 大三和弦结构、转位、ii–V–I、大小三和弦对比 |
| `intervals.ts` | 纯五 vs 纯八、13 音程全览、A4 频率、泛音列 |
| `rhythm.ts` | 切分、3/4 拍 |
| `keys.ts` | G 大调调号、关系小调、五度圈、中央 C 与谱号 |
| `staff.ts` | 五线谱线间、加线、大谱表、等音写法、音符时值、谱面验证与随机听写 |
| `timbre.ts` | 同音高不同音色、波形配方、ADSR 包络 |
| `compare.ts` | 三和弦 vs maj7、大三 vs sus4 |
| `quiz.ts` | 找 C4 / F♯4 / 第 3 级，点琴作答 |

## 八种舞台渲染

问题数据里的 `visual` 决定钢琴上方显示哪种图解，钢琴本身不变：

- `roll`：自动钢琴卷帘，每个音的起止、音高、当前步与游标都在一条时间线上。
- `compare`：A/B 双卡，当前正在播放的一侧高亮，适合大小调、纯五/纯八这类对照。
- `grid`：节奏网格，步进落点与当前格高亮，配节拍器「哒」。
- `explain`：谐波频谱条 + 频率数字，讲音色/泛音。
- `wave`：由 `TIMBRES` 的谐波配方实时算出**波形曲线**，并画 ADSR **包络曲线**。
- `staff`：一行或大谱表两行，按数据里的音高画线、间、加线、临时记号与时值；
  谱面音符可点，点了就在钢琴上响。
- `staffMap`：高音 / 低音两套谱的「线间 ↔ 琴键」映射表；整条线 / 间都是可点热区，
  不用瞄准小圆点，右侧列表同步高亮并报出 MIDI。
- `staffDrill`：随机谱面听写；只给谱面不给音名，点琴作答，连对计数、正确率、
  提示与换题，一轮结束给成绩。出题池只取落在谱表加线范围内的音。

声音全部由 `pages/music/audio/synth.ts` 用零依赖 Web Audio 合成：谐波加法 + ADSR，
不下载任何音频采样。音色切换、音量、`tick` 都由底部钢琴坞统一管理。

## 可拖拽的钢琴

底部 `PianoDock` 是一条 16px 的拖拽线 + 工具条 + 88 键钢琴：

- 往上拖变高、往下拖变矮，范围 190px–56vh，高度写入 `localStorage`（`ms-po.pianoHeight.v1`）。
- 工具条显示当前基音、主行键位、上下邻键、Shift 提示、音量与音色。
- 鼠标/触摸按琴键与拖动滑奏都可用；物理键盘由 `PianoDock` 分发，输入框聚焦时不抢键。

## 键盘绑定（设置页）

`#/music/settings` 可改：

- 基音 `C3 / C4 / C5`；默认 C4。
- 主行 12 个半音（默认 `z s x d c v g b h n j m`），点击输入框后按任意可绑键即可改。
- C4 的上下邻键：默认下方 `B3 → ,`、上方 `C♯4 → .`，两个独立入口。
- `Shift + 任意映射键 = 上方紧邻键`：从白键出发优先落在它上面的黑键，没有黑键则落到上面的白键；
  从黑键出发落到它上面的白键。物理键位用 `event.code` 归一化，Shift 改变字符时仍能命中。
- 修改立即生效并持久化；设置页底部有恢复默认。

## 用 CLI 检查与自动化

```bash
node bin/po.mjs serve --no-open
node bin/po.mjs routes
node bin/po.mjs health
node bin/po.mjs content get --json
```

`music.content.get/set` 这组 action 仍保留（15 条旧文案键，HTTP 等价
`GET/POST /api/music/content`），用于兼容既有脚本与 smoke 对账；当前问题页的讲解文案
以 `questions/*.ts` 的 `prompt / hint / intro / facts` 为准。

## 代码地图

```
src/modules/music/                    后端：旧文案读写 action（content.get / content.set）
src/web/frontend/routes/music.ts      路由 /music/:slug?（默认题 / 设置页共用）
src/web/frontend/app/shells/full/     全屏壳（只留舞台，不要侧栏）
src/web/frontend/pages/music/
  index.tsx                           页面装配：问题库 + 问题页/设置页 + PianoDock
  types.ts                            StageApi / QuestionSpec / DemoStep / KeyboardConfig
  theory.ts                           乐理纯函数：音阶/和弦/音程/调性/频率
  staff.ts                            五线谱坐标：音高 ↔ 第几线/间、加线、位置名、出题池
  audio/synth.ts                      Web Audio 合成引擎（7 种音色 + analyser + tick）
  questions/
    helpers.ts                        谱子构建器：scaleSteps / chordSteps / sideFrom...
    registry.ts                       问题注册表 + filter 标签
    scales.ts chords.ts intervals.ts rhythm.ts keys.ts staff.ts timbre.ts compare.ts quiz.ts
  components/
    QuestionList.tsx                  搜索 + 标签 filter + 设置 / Cookbook 入口
    QuestionView.tsx                  统一播放引擎：步骤/暂停/重播/跳步/验证
    CookbookPage.tsx                  一页纸速查（独立文本页，音名可试听）
    PianoDock.tsx                     可拖拽高度 + 工具条 + 物理键盘分发
    Piano.tsx                         88 键键盘（21–108），键面标记与手势
    stage/                            ScoreRoll / CompareStage / RhythmStage /
                                      TimbreBars / WaveStage / StaffStage /
                                      StaffSVG / StaffMap / StaffDrill
  settings/
    keyboard.ts                       键位 ↔ MIDI 映射与持久化
    KeyboardSettings.tsx              设置页
```

## 参考仓库（music 组）

实现时对照过 nx-kv `music` 组里的参考仓库，主要取用方式：

- **AgentDAW**：DAW 的「轨道/时间线」思路反着用——这里只保留一条时间线，问题步骤是投影，
  不做并列模块。
- **Tone.js / VexFlow / OpenSheetMusicDisplay**：合成与乐谱渲染的边界；本工作台用 Web Audio
  合成器 + 自绘卷帘/谱表，先讲「琴键上的空间关系」，不引入完整五线谱引擎。
- **Strudel**：pattern 即代码；节奏题用固定格数与循环落点表达 cycle。
- **piano-chords**：和弦结构、转位、级数的数据组织方式。
- **librosa / pyroomacoustics / SuperCollider / Dexed / wavesurfer.js**：频谱、谐波、声学与
  波形交互的概念参考；波形/包络曲线由 `partials + ADSR` 直接计算。

## 设计约束

- 钢琴永远是页面的底；任何问题都必须能「在琴上看见答案」，辅助图解只做补充。
- 问题不自己碰 DOM 或音频，统一通过 `StageApi.setMarks / playNote / setKeyHandler`。
- 新增概念 = 一份 `QuestionSpec` + 注册表登记；新增「渲染方式」才需要加 `stage/` 组件。
- 页面没有品牌栏与大标题；第一行就是问题本身。
