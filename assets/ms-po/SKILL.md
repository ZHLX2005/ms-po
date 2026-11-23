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

# 启动 Web 面板（默认端口 7654）
node bin/po.mjs serve            # 开发期：npm run dev（前端 7655 代理到 7654）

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

- `#/music`：第一题。
- `#/music/<slug>`：一题一页，例如 `#/music/c-major-triad`、`#/music/waveform-shapes`。
- `#/music/settings`：键盘绑定与钢琴设置。

左侧问题库支持搜索与标签 filter；`questions/registry.ts` 是唯一问题清单。
新增概念：在 `pages/music/questions/<子目录>.ts` 写 `QuestionSpec`，然后在
`registry.ts` 登记；不需要新建页面文件。

## 舞台与钢琴

- 问题数据里的 `visual` 选择图解：`roll`（卷帘）、`compare`（A/B 对比）、
  `grid`（节奏格）、`explain`（谐波频谱）、`wave`（波形 + ADSR 包络）、`staff`（谱号）。
- 所有图解只是辅助；答案始终通过 `StageApi.setMarks` 投影到底部 88 键钢琴。
- 底部钢琴可拖拽高度（190px–56vh），高度存 `localStorage` 的 `ms-po.pianoHeight.v1`。
- 键盘默认 C4 起，主行 `z s x d c v g b h n j m` 对应 12 半音；
  `,` / `.` 是 C4 下方/上方邻键；`Shift + 键` 取上方紧邻键（黑键优先，无黑键则白键）。

## 乐理讲解文案

`music.content.get/set` 这组 action 仍保留（15 条旧文案键），用于兼容既有脚本与
smoke 对账；当前问题页的讲解以 `questions/*.ts` 中的 `prompt / hint / intro / facts`
为准，不再由 store 覆盖。

```bash
node bin/po.mjs content get                 # 全部旧文案
node bin/po.mjs content get --json          # 机器可读
node bin/po.mjs content set --key scales.intro --text "先选主音，再听亮度。"
```

HTTP 等价 `GET/POST /api/music/content`。

## 典型会话

1. 用户要求启动面板 → `serve`，确认 http://127.0.0.1:7654 可访问。
2. 用户问「有哪些接口/命令」→ `routes`。
3. 用户要新增一个乐理概念 → 在 `questions/` 写 `QuestionSpec` + 注册表登记，
   跑 `npm run typecheck && npm run lint && npm test`。
4. 用户要把本 skill 装给 agent → `skill install ms-po`
   （安装钩子会校验当前目录是本项目根，并注入项目根路径）。

## 约束

- 操作本项目一律在项目根目录内调用本地 CLI。
- 本 skill 只能在 ms-po 项目根目录安装：非该目录会被安装钩子拒绝。
- 命令、参数与 flag 的权威清单看 `routes --json`，不要凭记忆杜撰。
- 不要恢复旧的「七个并列模块」结构；页面约束是一题一页、钢琴为唯一舞台。
