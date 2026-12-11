---
name: ms-po
description: 乐理学习工作台：一道问题一个页面，谱子自动播放并投影到同一台 88 键钢琴；支持 filter、可拖拽钢琴、键盘绑定与谱号/波形/包络图解。当用户要求操作本项目（启动服务/面板、查看路由与健康状态、安装本 skill、了解可用命令）时使用。触发词：ms-po、启动面板、skill install、查看路由、健康检查。
---
# ms-po skill

本项目是「CLI 与 Web 面板同源」的本机工具：一条 action 声明同时派生出
CLI 命令与 HTTP 路由。页面本身是问题驱动的工作台，不是并列功能模块。

- 项目根（安装时注入，固定值）：`{{PROJECT_ROOT}}`

## 常用命令

在项目根目录执行：

```bash
# 不安装直接启动（发布到 npm 后）
npx ms-po serve

# 启动 Web 面板（默认端口 7654，只听 127.0.0.1）
node bin/po.mjs serve            # 开发期：npm run dev（前端 7655 代理到 7654）

# 部署到服务器 / 局域网访问：监听 0.0.0.0（页面的同源请求照常可用）
node bin/po.mjs serve --host 0.0.0.0 --port 7654 --no-open

# 公网部署必须给口令（不给会随机生成并打印在启动日志里）
node bin/po.mjs serve --host 0.0.0.0 --port 7654 --password 换成你的口令 --no-open

# 用口令换令牌（curl / agent 用；面板登录页走同一个接口）
curl -s -X POST http://127.0.0.1:7654/api/auth/login \
  -H 'content-type: application/json' -d '{"password":"你的口令"}'
# 之后请求带：authorization: Bearer ms1.…  或  x-ms-po-token: ms1.…

# 查看全部命令与 HTTP 路由对照
node bin/po.mjs routes

# 健康检查
node bin/po.mjs health

# skill：列出 / 导出 / 安装
node bin/po.mjs skill list
node bin/po.mjs skill get ms-po
node bin/po.mjs skill install ms-po
node bin/po.mjs skill install --all   # 一次装全部 skill（与 name / --group 互斥）
```

加 `--json` 可获取机器可读输出（错误时同样输出 JSON）。

## 页面入口

页面按**垂直分层**组织：「切换条目的列表页」与「主要体验的内层页」是两个不同的全屏页，
内层页上不再有侧栏，也没有模块切换条。

- `#/musicqna`：问题库，一屏看全 46 题（搜索 + 标签过滤 + Cookbook 入口）；场景题置顶成宽卡。
- `#/musicqna/<slug>`：一题一页，例如 `#/musicqna/c-major-triad`、`#/musicqna/waveform-shapes`、
  `#/musicqna/scenario-key-chain`、`#/musicqna/scenario-chord-stack`、`#/musicqna/scenario-transpose`、
  `#/musicqna/scenario-fifths`、`#/musicqna/scenario-score-anatomy`（组合场景）。
- `#/musicqna/cookbook`：文档站式速查（左树 / 中文档 / 右本页目录，`?doc=<id>` 可深链）。
- `#/music-practice`：曲目库，一屏看全所有练习谱（内置 4 首 + 已落盘的），点卡片进入。
- `#/music-practice/<id>`：单曲目练习页（整首五线谱 + 控制条 + 跟手判定）；老的
  `#/music-practice?score=<id>` 深链仍然认。页面顶部紧贴一行小字**基础信息**（调号 / 拍号 /
  速度 / 谱号 / 小节 / 音数 / 声部 / 来源），下面一行标题，再下面是逐条列出的**谱面档案**
  （调号构成 / 每小节拍数 / 总时长 / 音域 / 时值构成 / 力度 / 踏板 / 延音 / 重音 / 临时记号 /
  指法 / 乐句）。档案由 `pages/music-practice/profile.ts` 从谱面时间轴算出——**不写死**，
  换一份谱子信息自动跟着变。
- `#/music-keys`：键盘绑定与钢琴设置（内层全屏页，从任意页右上角的 ⚙ 进入；老的
  `#/musicqna/settings` 会跳到这里）。它不进导航。

内层页顶栏只有「‹ 返回」和一个 ⚙；模块切换只出现在两个列表页上。
`questions/registry.ts` 是唯一问题清单。新增概念：在 `pages/musicqna/questions/<子目录>.ts`
写 `QuestionSpec`，然后在 `registry.ts` 登记；不需要新建页面文件。

**两个模块严格分开**：`musicqna` 是知识（问答 / 图解 / 验证），`music-practice` 是练习
（谱面 / 跟手 / 循环）。它们只共用三样东西：底部钢琴、键盘绑定、列表页上的模块切换。
按键弹琴只是备用通道（用户有真琴，练习不需要键盘），所以键位 UI 只留在 `#/music-keys`，
练习页的钢琴坞不再显示键位说明。

## 舞台与钢琴

- 问题数据里的 `visual` 选择图解：`roll`（卷帘）、`compare`（A/B 对比）、
  `grid`（节奏格）、`explain`（谐波频谱）、`wave`（波形 + ADSR 包络）、`staff`（谱号）、
  `staffMap`（线间 ↔ 琴键映射）、`staffDrill`（随机听写）、`keySig`（调号地图：15 个调号
  按五度圈排开，点一个就同时换谱面调号、七个音级与钢琴批注，音名 / 唱名对照在表里）、
  `scenario`（组合场景：`scenario.blocks` 按顺序挂内置块 `prose` / `keySig` / `clef` / `transpose` / `fifths` / `semitones` /
  `staffRead` / `keyQuiz` / `scoreAnatomy` / `roll` / `compare` / `links`，把一组知识点串成一页；`roll` /
  `compare` 直接引用现成单题的 `slug`；新增知识点只加数据）。
  `scoreAnatomy`（谱面解剖：真谱按原图像素坐标重画，每个符号一枚编号批注，点卡只亮这一族，
  可逐音点亮、带三组对照 demo）。
- 单题可以写 `scenarioOf: '<场景 slug>'`：列表页默认把它收进「场景内单题」折叠区，
  搜索与 `#/musicqna/<slug>` 深链都不受影响。
- 所有图解只是辅助；答案始终通过 `StageApi.setMarks` 投影到底部 88 键钢琴。
- 底部钢琴可拖拽高度（190px–56vh），高度存 `localStorage` 的 `ms-po.pianoHeight.v1`。
- 钢琴上方的「下落音符」轨道槽（只有练习页用）：工具条「下落音符」开关可整条关掉，
  **轨道与琴键之间**的拽线改轨道高度——往下拽轨道变高（轨道要空间时会把钢琴坞一起拉高，
  琴键始终留住 118px），往上拽轨道变矮；音符按轨道高度缩放，窗口恒为前方 5 拍。
  状态存 `ms-po.fallOpen.v1` / `ms-po.fallHeight.v1`，坞太矮时自动收起。
- 键盘默认 C4 起，主行 `z s x d c v g b h n j m` 对应 12 半音；
  `,` / `.` 是 C4 下方/上方邻键；`Shift + 键` 取上方紧邻键（黑键优先，无黑键则白键）。
  这套绑定在 `#/music-keys` 改；练习页不显示键位。

## 乐理讲解文案

`musicqna.content.get/set` 这组 action 仍保留（15 条旧文案键），用于兼容既有脚本与
smoke 对账；当前问题页的讲解以 `questions/*.ts` 中的 `prompt / hint / intro / facts`
为准，不再由 store 覆盖。

```bash
node bin/po.mjs content get                 # 全部旧文案
node bin/po.mjs content get --json          # 机器可读
node bin/po.mjs content set --key scales.intro --text "先选主音，再听亮度。"
```

HTTP 等价 `GET/POST /api/musicqna/content`。

## 跟手练习：练习谱怎么落盘

用户发来一张谱子截图（简谱或五线谱）时，agent 的主路径是：识别 → 写成下面这份 JSON →
`score save --file` 落盘 → 曲目库页 `#/music-practice` 立刻多一张卡片，点进去就能练
（或直接 `#/music-practice/<id>`）。曲目库页右上角「＋ 导入练习谱」是同一条通道的 UI 版本
（粘贴 JSON 落盘）。

```bash
node bin/po.mjs score list                  # 谱库（内置 4 首 + 已落盘的），--json 带 storedIds
node bin/po.mjs score save --file ./song.json
node bin/po.mjs score save --score '{"title":"…","key":"C","measures":[[…]]}'
node bin/po.mjs score delete --id my-song
```

HTTP 等价 `GET / POST /api/music-practice/scores`、`DELETE`（带 id）。同 id 覆盖。

### 练习谱 JSON

```jsonc
{
  "id": "two-hand-etude",        // 可省，缺省按标题生成；同 id 覆盖
  "title": "双手练习曲",
  "subtitle": "降 E 大调 · 大谱表",
  "source": "内置示例",
  "key": "Eb",                   // C / G / F / Bb / Am / F#m …（主音字母 + 可选升降 + 可选 m）
  "timeSig": [4, 4],             // 可省，默认 4/4
  "bpm": 76,                     // 可省，默认 90
  "clef": "grand",               // treble | bass | grand（grand = 双手大谱表）
  "measures": [
    // 写法一：单声部，事件数组（最常见）
    [{ "degree": 3, "len": 1, "finger": 3 }, { "degree": 0, "len": 2 }],
    // 写法二：需要声明弱起 / 不完整小节
    { "notes": [{ "degree": 1, "len": 2 }], "beats": 2 },
    // 写法三：双手谱 —— R / L 各自累加时值，页面按「同一拍」自动对齐
    {
      "R": [{ "degree": 3, "len": 0.25 }, { "degree": 4, "len": 0.25 }, { "degree": 5, "len": 3.5 }],
      "L": [{ "degree": 1, "len": 4 }],
      "marks": ["mf"]            // 小节下方的力度 / 踏板记号，如 ["f", "Ped."]
    }
  ],
  "phrases": [{ "name": "第 1 句", "from": 0, "to": 4 }],   // 可省，默认每 2 小节一句
  "note": "给练习者的一句话"
}
```

一个音的字段：

| 字段 | 含义 |
| --- | --- |
| `degree` | 简谱级数 1–7；`0` = 休止符 |
| `len` | 时值（四分音符 = 1）：`4` 全 / `2` 二分 / `1` 四分 / `0.5` 八分 / `0.25` 十六分；`1.5` = 附点四分 |
| `accidental` | 临时记号 `-1` 降 / `0` 不写 / `+1` 升（调号里已有的不用写） |
| `octave` | `0` 中音区（简谱不加点），`+1` 高八度，`-1` 低八度 |
| `finger` | 指法 1–5 |
| `hand` | `R` / `L`（单声部写法里可标；`{R,L}` 写法里不用标） |
| `tie` | `true` = 延音线，连到下一个同音高（示范播放不重新击键、跟手不用再按，时值自动接长） |
| `accent` | `true` = 重音记号 `>` |
| `lyric` | 歌词 / 唱名标注 |

一个事件也可以是**数组**（同时发声的和弦，最多 6 个音）。时值对不上拍号不会拒绝，
只会在 `score save` 的返回值里给 `warnings`（按「右手 / 左手」分别提示）。

## 典型会话

1. 用户要求启动面板 → `serve`，确认 http://127.0.0.1:7654 可访问；
   要给别人 / 公网访问就 `--host 0.0.0.0 --password <口令>`（没给口令会自动生成并打印），
   之后所有 `curl` 都要带 `x-ms-po-token`（先 `auth login` 换票）。
2. 用户问「有哪些接口/命令」→ `routes`。
3. 用户要新增一个乐理概念 → 在 `questions/` 写 `QuestionSpec` + 注册表登记，
   跑 `npm run typecheck && npm run lint && npm test`；要验真实交互时，
   起服务 + 一个 headless Chrome，再跑 `CDP_PORT=<端口> npm run test:browser`（Node 20+）。
4. 用户发来谱子截图要练 → 识别成练习谱 JSON → `score save --file` → 曲目库
   `#/music-practice` 里点卡片，或 `#/music-practice/<id>` 直接练
   （双手谱写 `clef: "grand"` + `{R,L}` 小节）。
5. 用户要把本 skill 装给 agent → `skill install ms-po`
   （安装钩子会校验当前目录是本项目根，并注入项目根路径）。

## 约束

- 操作本项目一律在项目根目录内调用本地 CLI。
- 本 skill 只能在 ms-po 项目根目录安装：非该目录会被安装钩子拒绝。
- 命令、参数与 flag 的权威清单看 `routes --json`，不要凭记忆杜撰。
- 不要恢复旧的「七个并列模块」结构；页面约束是一题一页、钢琴为唯一舞台。



