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

默认打开 http://127.0.0.1:7654/#/musicqna（问题库）；端口被占会自动顺延，`--no-open` 可不开浏览器，
`--port 7660` 可换端口。跟手练习的曲目库在 `/#/music-practice`。

部署到服务器 / 想让局域网访问：`npx ms-po serve --host 0.0.0.0`（监听地址默认 `127.0.0.1`，
只在本机可用；跨站防护对同源请求放行，所以 `--host` 后从别的机器打开页面也能正常调接口）。

**一定要带口令**：`npx ms-po serve --host 0.0.0.0 --password 你的口令`，或者先 `export MS_PO_PASSWORD=…`。
绑 `0.0.0.0` 却没给口令时会**随机生成一个并打印在启动日志里**（不会裸奔）。
面板第一次打开是口令页，输对了换一个 7 天有效的令牌（`ms1.<到期>.<签名>`），之后请求带
`x-ms-po-token` 或 `authorization: Bearer`。想给 curl / agent 直接换票：

```bash
curl -s -X POST http://127.0.0.1:7654/api/auth/login \
  -H 'content-type: application/json' -d '{"password":"你的口令"}'
# → {"ok":true,"data":{"token":"ms1.…","expiresAt":…,"ttlDays":7}}
```

只绑回环、又没设口令时鉴权整个关闭——本机点开即用，不打扰。

## 部署到自己的服务器（SSH，一条命令）

仓库里带了一份 `scripts/deploy.py`：本地构建 → 打包 → scp 上传 → 远端解包装依赖 →
写 systemd unit 和远端 `.env` → 重启 → 健康检查。只依赖 Python 3.8+ 标准库与本机 OpenSSH。

```bash
cp .env.example .env     # 填三行：服务器地址 / 面板端口 / 访问口令
python scripts/deploy.py           # 全流程（含 npm run build）
python scripts/deploy.py --skip-build   # 复用本地 dist/，只上传重启
python scripts/deploy.py --dry-run      # 只打印将执行的动作
```

`.env`（服务器地址、端口、口令）已在 `.gitignore` 里，不会进 git。部署时口令只经 SSH stdin
写进服务器 `/opt/ms-po/.env`（`chmod 600`），systemd unit 通过 `EnvironmentFile` 读取，
unit 文件本身不含口令、可以直接看。重启的服务是 `ms-po.service`（`Restart=always`、开机自启），
日志在 `/var/log/ms-po.log`；学习记录仍然落在 `/root/.ms-po/store.json`，重新部署不会动它。

可选配置（默认值见脚本顶部注释）：`MS_PO_DEPLOY_USER`（默认 `root`）、`MS_PO_DEPLOY_SSH_PORT`、
`MS_PO_DEPLOY_SSH_KEY`（不给就走 `~/.ssh/config`）、`MS_PO_DEPLOY_REMOTE_DIR`（默认 `/opt/ms-po`）、
`MS_PO_DEPLOY_SERVICE`（默认 `ms-po`）。

谱库随包带了一份（`assets/ms-po/builtin-scores.json`：《唯一》《我用什么把你留住》等），
新机器 / 新服务器第一次启动就有东西可练，store 里同 id 的记录优先覆盖它。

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

浏览器回归（可选，真实 Chrome + CDP；验证头部行数、文档表、场景批注、移动端等）：

```bash
# 1. 起服务
npx ms-po serve --no-open
# 2. 另开一个 headless Chrome（端口可换）
chrome --headless=new --remote-debugging-port=9333 --user-data-dir=/tmp/ms-po-cdp about:blank
# 3. 跑断言
CDP_PORT=9333 npm run test:browser
```

这个脚本需要 Node 20+（全局 `WebSocket`），不放进 `npm test`；应用本体仍是 Node 18+。

## 两个模块：知识问答 / 跟手练习

页面按**垂直分层**组织：「切换条目的列表页」与「主要体验的内层页」是两个不同的全屏页，
内层页上只有「‹ 返回」和一个 ⚙，没有侧栏，也没有模块切换条。列表页左上角的切换条在两个
模块之间跳，它们只共用底部钢琴、键盘绑定与切换条本身。

**知识问答（`#/musicqna`）——一题一页**

- `#/musicqna`：问题库，一屏看全所有题（搜索 + 标签过滤 + Cookbook 入口）。
- `#/musicqna/<slug>`：直接打开某个概念，可收藏、可分享、可后退；未知 slug 回到问题库。
- `#/musicqna/cookbook`：**文档站**速查手册（键盘、五线谱、调号、场景、加题、CLI、排查）。
  用 [VitePress](https://vitepress.dev) 构建，正文就是 `docs/*.md`，导航只认 `docs/sidebar.json`
  （配置驱动：加一篇 = 加一个 md + 在 sidebar 里挂一行）。面板这边只把整站 iframe 进来，
  深链仍是 `?doc=<id>`，站内翻页会同步回地址栏；音名胶囊保留「点一下发声」。
  单独调文档：`npm run docs:dev`（5173）；`npm run build` 会顺带构建并拷进 `dist/web/public/cookbook`。
- 键盘绑定与钢琴设置沉在更内层的 `#/music-keys`（右上角 ⚙ 进入；旧的 `#/musicqna/settings` 会跳过来）。

问题库页支持关键词搜索与标签 filter（音阶 / 和弦 / 音程 / 节奏 / 调性 / 音色 /
对比 / 基础 / 五线谱 / 验证 / 场景）。每道题的数据只描述「步骤 + 标记 + 文案」，页面共用同一套播放引擎：
自动逐步 `setMarks` + `playNote`，可暂停、重播、跳步；验证题把钢琴点击接管为作答。
新增一个问题只需要在 `questions/<子目录>.ts` 写一份 `QuestionSpec` 并在
`registry.ts` 登记，路由与 filter 会自动带上它，不需要新页面文件。

> **内容约定：提问 → 场景。** 提出的每个问题都做成 `visual: 'scenario'` 的条目（`questions/scenario-*.ts`：
> prose 拆概念 + 一个可操作的块），在 `#/musicqna` 置顶成宽卡；单题只作为它的深入链接。
> 不满足于在对话里给一段文字答案——没有落进这里的回答，等于没有回答。

当前 46 题分布（5 道**场景题** + 41 道单题）：

| 子目录 | 概念 |
| --- | --- |
| `scenarios.ts` | 场景组合：调号 × 五线谱 × 钢琴；和弦 × 音程 × 钢琴 |
| `scenario-transpose.ts` | 场景：移调 × 调号 × 和声（12 个调里的同一句旋律与 I–IV–V–I） |
| `scenario-fifths.ts` | 场景：调号是按五度圈长出来的，不是按半音平移（15 个调一格一个记号） |
| `scenario-score-anatomy.ts` | 场景：把《唯一》前奏谱当标本，逐个符号批注（调号 / 拍号 / 速度 / 力度 / 重音 / 符杠 / 延音线 / 踏板 / 全音符） |
| `scales.ts` | C 大调、大小调对比、多利亚调式 |
| `chords.ts` | 大三和弦结构、转位、ii–V–I、大小三和弦对比 |
| `intervals.ts` | 纯五 vs 纯八、13 音程全览、A4 频率、泛音列 |
| `rhythm.ts` | 切分、3/4 拍 |
| `keys.ts` | G 大调调号、关系小调、五度圈、中央 C 与谱号 |
| `key-signature.ts` | 调号总览：15 个调号的完整表、音名 vs 唱名、从调号反推主音、调号如何落到每个 B / E / A |
| `staff.ts` | 五线谱线间、加线、大谱表、等音写法、音符时值、谱面验证与随机听写 |
| `staff-reading.ts` | 谱号命名、调号、拍号、附点、休止符 |
| `timbre.ts` | 同音高不同音色、波形配方、ADSR 包络 |
| `compare.ts` | 三和弦 vs maj7、大三 vs sus4 |
| `quiz.ts` | 找 C4 / F♯4 / 第 3 级，点琴作答 |

**跟手练习（`#/music-practice`）——纯练习，不讲知识**

- `#/music-practice`：曲目库，一屏看全所有练习谱（内置 4 首 + 已落盘的），卡片上带调号 /
  拍号 / 速度 / 小节数 / 双手标记与练习进度；右上角「＋ 导入练习谱」粘贴练习谱 JSON **或 MusicXML**
  （自动认格式，MusicXML 会保留原文件）；每张卡的 ⤓ 可导出 MusicXML 4.0，直接拖进 MuseScore / Dorico。
- `#/music-practice/<id>`：单曲目练习页（老的 `?score=<id>` 深链仍然认）。整屏**分区**而不是卡片：
  左边铺谱面、右边一列现场信息（当前位置 / 分句 / 循环 / 谱面档案），两栏之间的分隔线可拖，
  宽度记在本地；钢琴坞照旧在底部，可以拽高。顶栏只留「‹ 曲目库」、显示模式、面板开关和一个 ⚙。
- **谱面任意位置都能点**：不必压在符头上——横向按小节盒换算成拍，点在空白处、行首、行尾也会跳过去；
  按住拖动就是连续 scrub。当前小节有底色，循环区间有淡紫色带，A/B 落点有竖标。
- **两种显示模式**：整谱（按宽度铺满，太长就纵向滚动）与单行（只放大当前行）；`O` 键切换。
- **悬浮控制条**：图标化（播放 / 逐音 / 示范·跟手 / 循环 / 速度 / 节拍器 / 显示模式），
  可拖到任意位置，闲置 2.6 秒自动收成小胶囊（键盘焦点在工具条内时不收），`T` 整条隐藏——观察谱面与钢琴时它不占版面。
- 循环：不循环 / 本句 / A–B。A、B 两个落点不分先后，吸到最近的音符上，只设一个点不会伪造区间；
  示范与跟手两个模式共用同一套回卷逻辑（越过终点回到起点）。
- 跟手模式弹对了才往下走（双手谱要求同一拍的两只手都按对）；也有节拍器；下落音符与琴键横向对齐。
- 快捷键：空格 播放/暂停、←/→ 逐音、Home 回开头、`[` `]` 设 A/B、`L` 循环、`O` 显示模式、`T` 控制条。
- **MusicXML 往返**：导入支持调号 / 拍号 / 速度 / 大谱表 / 和弦 / 休止 / forward / 延音线 / 附点 /
  重音 / 力度 / 踏板 / 指法 / 歌词；导出写合法的 `<type>+<dot>`、成对的 `<tie>/<tied>`、大谱表的
  `<backup>`、速度与踏板。内置四首谱的「导出 → 再导入」有单测逐音比对。

练习谱 JSON 格式与 `score list / save / delete` 用法见 `assets/ms-po/SKILL.md`。

## 十种舞台渲染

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
- `keySig`：调号地图。15 个调号按五度圈排成一条线（7 降 → C → 7 升），点哪个调，
  谱面的调号、七个音级的音名 / 唱名、钢琴上点亮的七个键和「怎么认出主音」的规则一起换；
  可以逐级听、整条音阶听、听主和弦。数据在 `components/theory/keytable.ts`（纯函数，可单测）。
- `scenario`：组合式场景。一份 `scenario.blocks` 按顺序挂载内置块（`prose` / `keySig` /
  `clef` / `staffRead` / `transpose` / `fifths` / `semitones` / `keyQuiz` / `scoreAnatomy` / `roll` / `compare` / `links`），把一组相关知识点串成一页；
  `roll` / `compare` 直接引用现成单题的舞台（写 `slug`），不复制数据。列表页会把场景单独置顶
  成一张宽卡，被它吸收的单题（`scenarioOf`）收进「场景内单题」折叠区，深链全部保留。
- `transpose` 块：移调舞台。12 个调一排，`mode: 'melody'` 用小星星第一句演示「级数不动、音名全换」，
  `mode: 'cadence'` 用 I–IV–V–I 演示「换调后和声关系不变」；谱面调号、七个音级与钢琴批注同步换。
- `fifths` 块：五度圈舞台。15 个调按顺序排成一条可点的轨，◀ / ▶ 走一格，谱面上的调号就多一个记号，
  新加的那个用琥珀色点亮（`StaffSVG` 的 `keySigHot`）；下面七个音名格同步标出它落在第几级。
- `scoreAnatomy` 块：谱面解剖舞台。拿一张真谱（《唯一》前奏 1–3 小节）按原图像素坐标重画双谱表，
  每个符号挂一枚编号批注（点开读「在哪 / 什么意思 / 怎么弹」），点符号卡只亮这一族；
  `▶` 按 ♩ 逐音点亮符头，另带三组对照 demo（重音有无、p 与 f、延音线 vs 重弹）。

声音全部由 `components/piano/synth.ts` 用零依赖 Web Audio 合成：谐波加法 + ADSR，
不下载任何音频采样。音色切换、音量、`tick` 都由底部钢琴坞统一管理。

## 可拖拽的钢琴

底部 `PianoDock` 是一条 16px 的拖拽线 + 工具条 + 88 键钢琴：

- 往上拖变高、往下拖变矮，范围 190px–56vh，高度写入 `localStorage`（`ms-po.pianoHeight.v1`）。
- 工具条显示当前基音、主行键位、上下邻键、Shift 提示、音量与音色；单曲目练习页传
  `showKeys={false}`，只留音量与音色（练的是真琴，不需要键位说明）。
- 鼠标/触摸按琴键与拖动滑奏都可用；物理键盘由 `PianoDock` 分发，输入框聚焦时不抢键。
- 钢琴上方有一条「与琴键对齐」的轨道槽：跟手练习把下落音符 portal 进来，空槽不占高度。
  声明了 `lane` 的页面会多两样东西：工具条上的「下落音符」开关（关掉后轨道整条收起，
  琴键长满整个坞），以及轨道与琴键之间的一条拽线——拖它改「轨道 : 琴键」的比例，
  音符会跟着轨道高度缩放（窗口始终是前方 5 拍）。开关与比例都记在 `localStorage`
  （`ms-po.fallOpen.v1` / `ms-po.fallHeight.v1`）；坞太矮时轨道自动收起，拖高就回来。

## 已知限制

- Cookbook 的搜索是 VitePress 本地搜索（按页切片，不做中文分词），换主题 / 加插件改
  `docs/.vitepress/theme` 与 `config.mts`，不再动 React 侧。
- 文档站是独立构建的静态站，样式与面板各自一套 token；想让两边完全同步换肤要改两处。
- 场景块 `prose / keySig / clef / staffRead / transpose / fifths / semitones / keyQuiz / roll / compare / links` 是预设枚举；
  新增交互类型要同时加 `ScenarioBlock` kind 与组件（`BlockBody` 的 `never` 守卫会在类型检查时提醒）。
- `roll` / `compare` 块是静态引用，播放请打开对应单题；这样场景页不会和单题的播放引擎抢钢琴。
- `npm run test:browser` 需要 Node 20+、已启动的服务与 Chrome/CDP，默认不进入 `npm test`。

## 键盘绑定（内层设置页）

`#/music-keys` 可改（两个模块右上角的 ⚙ 都进这里；旧的 `#/musicqna/settings` 会跳过来）。
键盘弹琴只是备用通道——有真琴的话练习不需要键盘，所以键位 UI 不出现在练习页上，只留在这个
内层页，绑定好的键会直接标在下面的钢琴上：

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
node bin/po.mjs score list --json
node bin/po.mjs score save --file ./song.json
```

`musicqna.content.get/set` 这组 action 仍保留（15 条旧文案键，HTTP 等价
`GET/POST /api/musicqna/content`），用于兼容既有脚本与 smoke 对账；当前问题页的讲解文案
以 `questions/*.ts` 的 `prompt / hint / intro / facts` 为准。
`music-practice.score.list/save/delete`（HTTP `GET/POST /api/music-practice/scores`）
是练习谱的读写删；JSON 格式见 `assets/ms-po/SKILL.md`。

## 代码地图

```
src/modules/musicqna/                  后端：旧文案读写 action（content.get / content.set）
src/modules/music-practice/            后端：练习谱 store + score.list / save / delete
  schemas.ts                           练习谱契约（单声部 / {notes,beats} / 双手 {R,L}）
  scores-store.ts                      store 读写、时值警告（按声部）
  scores-default.ts                    内置示例谱（含双手大谱表 two-hand-etude）
src/web/frontend/routes/musicqna.ts    路由 /musicqna/:slug?（问题库 / 一题一页 / cookbook）
src/web/frontend/routes/music-practice.ts  路由 /music-practice/:scoreId?（曲目库 / 单曲目）
src/web/frontend/routes/music-keys.ts  路由 /music-keys（内层设置页，不进导航）
src/web/frontend/components/
  theory/                              乐理纯函数 + 五线谱坐标（两个模块共用）
  piano/                               PianoDock / 88 键键盘 / synth / 键位绑定
  music-modules/                       列表页上的「知识问答 | 跟手练习」切换条
  inner-top/                           内层页顶栏（‹ 返回 + ⚙）
src/web/frontend/assets/music-stage.css  两个模块共用的版式（列表页 / 内层页 / 钢琴坞）
src/web/frontend/pages/musicqna/
  index.tsx                            薄路由：问题库 ↔ 单题页 ↔ cookbook
  questions/                           QuestionSpec 注册表与 43 题
  docs/                                内联 Markdown 渲染（marked，场景块用）与类型
  components/                          QuestionIndex / QuestionStage / QuestionView / CookbookPage / stage/* / scenario/*
docs/                                  VitePress 文档站：*.md 正文 + sidebar.json 导航 + .vitepress 配置与主题（Note 音名组件）
src/web/frontend/pages/music-practice/
  index.tsx                            薄路由：曲目库 ↔ 单曲目练习页
  useScores.ts                         两个页面共用的谱库读取
  model.ts                             练习谱 → 时间轴（按声部累加时值、同一拍合成事件）
  staffLayout.ts                       排版纯函数：分行 / 命中（点谱面任意位置）/ 连梁 / 延音线
  loop.ts                              循环纯逻辑：区间解析 / 越界回卷 / 跟手下一音 / A-B 归一化
  usePracticeEngine.ts                 播放引擎：示范推进 / 跟手判对错 / 节拍器 / 进度落盘
  components/                          PracticeLibrary / PracticeStage / PracticeStaff / staffParts /
                                       PracticeRail（右侧现场面板）/ FloatingTransport（悬浮控制条）/ PracticeRoll
src/web/frontend/pages/music-keys/
  index.tsx                            键盘绑定与钢琴设置（内层全屏页）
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
- 「切换条目」与「主要体验」是两个不同的全屏页：列表页一屏看全，内层页一屏只做一件事，
  内层页上不再放侧栏与模块切换条。
- 按键弹琴是备用通道（用户有真琴），键位 UI 只留在内层页 `#/music-keys`。




