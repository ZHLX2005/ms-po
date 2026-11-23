# ms-po · 乐理学习工作台

一台 88 键钢琴是唯一的「舞台」：音阶、和弦、音程、节奏、调性、音色、验证七个模块，
都只是往同一台琴上投射不同的标记、手势与声音。点琴键发声，模块把结果画在键上；
换模块不换舞台，所以「听到的音」和「看到的键」永远是同一个东西。

技术栈是 nx-nx 的 `server-cli-web` 骨架：React 19 + TypeScript + Vite，
后端 action 同时派生 CLI 与 HTTP，agent 可以用命令行改面板里的讲解文案。

## 快速开始

```bash
npm install
npm run build
npm run serve           # 等价 node bin/po.mjs serve
```

打开 http://127.0.0.1:7920/#/music 。端口被占会自动顺延；`--no-open` 可不开浏览器。
每个模块都可以深链：`#/music?m=chords`（scales / chords / intervals / rhythm / keys / timbre / quiz），
切换模块也会写回 URL，方便收藏和对比。

开发期（vite 热更新 + 后端直跑源码）：

```bash
npm run dev
```

全量校验：

```bash
npm test                # lint + typecheck + build + smoke + unit
```

## 七个模块

| 模块 | 在钢琴上做什么 |
| --- | --- |
| 音阶 | 点亮主音与全音阶，标级数；上行/下行自动演示，给出全音/半音公式 |
| 和弦 | 点亮根音+结构音，可转位；12 种和弦、7 组进行、级数试听 |
| 音程 | 自由点两键测距离（度数/半音/频率比）；听辨训练四选一 |
| 节奏 | 下半段白键变 16 格节奏板，踩键录音，节拍器循环回放，拍号切换 |
| 调性 | 五度圈选调，琴上同时点亮音阶与主和弦，列调号、关系小调、各级和弦 |
| 音色 | 1–8 号谐波振幅滑杆，实时波形+频谱；同一音高不同谐波配方 |
| 验证 | 音名/级数/音程/和弦四种题型轮换，点琴键作答，连击与正确率存 localStorage |

所有声音由 `pages/music/audio/synth.ts` 用零依赖 Web Audio 合成：谐波加法 + ADSR，
不下载任何音频采样。

## 用 CLI 改面板文案

15 条讲解文案存在 store 的 `musicContent` 覆盖层，默认值在
`src/modules/music/content-defaults.ts`。Web 上能做的，CLI 都能做：

```bash
node bin/po.mjs content get
node bin/po.mjs content get --json
node bin/po.mjs content set --key scales.intro --text "先选主音，再听亮度。"
```

键名白名单：`site.subtitle`、`scales.intro`、`scales.tip`、`chords.intro`、
`chords.progression`、`intervals.intro`、`intervals.training`、`rhythm.intro`、
`rhythm.tip`、`keys.intro`、`keys.circle`、`timbre.intro`、`timbre.theory`、
`quiz.intro`、`footer.hint`。写入后刷新页面即生效，无需重启。

HTTP 等价接口：`GET /api/music/content`、`POST /api/music/content`（body `{key,text}`）。

## 代码地图

```
src/modules/music/          后端：文案读写 action（content.get / content.set）
src/web/frontend/routes/music.ts       路由 /music + 导航「钢琴工作台」
src/web/frontend/app/shells/full/     全屏壳（只留舞台，不要侧栏）
src/web/frontend/pages/music/
  index.tsx                 页面装配：钢琴 + 模块切换 + 文案注入
  theory.ts                 乐理纯函数：音阶/和弦/音程/调性/节奏型
  ui.tsx                    面板原语：Stage/Side/Stat/Chip/Note/Field
  audio/synth.ts            Web Audio 合成引擎（7 种音色 + analyser + tick）
  components/Piano.tsx      88 键键盘（21–108），键上标记/按压/手势
  panels/*Panel.tsx         七个模块，各自只负责「往琴上投射什么」
```

## 参考仓库（music 组）

实现时对照过 nx-kv `music` 组里的参考仓库，主要取用方式：

- **AgentDAW**：DAW 的「轨道/时间线」思路反着用——这里只保留一条时间线（节拍器），
  模块是投影层，不是并列轨道。
- **Tone.js / VexFlow / OpenSheetMusicDisplay**：合成与乐谱渲染的边界；本工作台刻意
  不引入五线谱，先把「琴键上的空间关系」学清楚。
- **Strudel**：模式（pattern）即代码；节奏面板的 16 格网格与循环回放借鉴其 cycle 概念。
- **piano-chords**：和弦结构、转位、级数的数据组织方式。
- **librosa / pyroomacoustics / SuperCollider / Dexed / wavesurfer.js**：频谱、谐波、
  声学与波形交互的概念参考（本实现用 Web Audio 的 AnalyserNode 做实时频谱）。

## 设计约束

- 钢琴永远是页面的底，模块不抢舞台；任何模块都必须能「在琴上看见答案」。
- 新增模块 = 在 `panels/` 加一个组件 + 在 `index.tsx` 的 `PANELS` 注册 + `MarkMap` 投影，
  不新增页面、不改路由。
- 面板不自己发声，统一走 `PanelApi.playNote / tick`，保证音色、音量、录音行为一致。
