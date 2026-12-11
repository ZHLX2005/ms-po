---
name: scan-to-mspo-score
description: |
  把 PDF 或图片乐谱转换成 ms-po 练习谱：NoteLens 本地识谱 → 整曲 MusicXML → 落盘进 ms-po 曲目库。
  Use when the user sends a PDF / 图片 / 截图 of sheet music and wants it playable in ms-po,
  says "把这张谱子加进 ms-po"、"识别成乐谱"、"转成练习谱"、"加到曲目库"、"识谱",
  or asks to run a NoteLens OCR job. Also use to re-import / fix an imported score.
  Do NOT use for: 只读谱内容不做转换；已经在谱库里的谱子的播放 / 进度 / 循环设置；
  与 ms-po 无关的 MusicXML 解析问题；纯音频 / MIDI 处理。
---

# 扫描件 → ms-po 练习谱

本 skill 属于 ms-po 仓库，脚本在 `.claude/skills/scan-to-mspo-score/scripts\`，
下面所有命令都在**仓库根目录**执行。识谱服务（NoteLens）是本机装的便携包，
换机器要改 `references/local-env.md` 里的路径。

## 基础设施

### 识谱服务（NoteLens）

```powershell
Start-Process -FilePath "D:\app\NoteLens\NoteLens.exe" -WorkingDirectory "D:\app\NoteLens" -WindowStyle Hidden
```

- 这是个 GUI 程序（WebView2 壳），启动后拉起自带的 Python 服务（`runtime\python` + `app\server.py`），监听 **8000**。`-WindowStyle Hidden` 是为了不让窗口占住前台；后台跑不影响识谱。
- **不用装任何环境**：便携包自带 Python 3.12、Copista 权重、SoundFont。第一次起要等权重加载，起来之前请求会返回 409。
- **配置在启动时读**：`outputs\llm_config.json`（enabled / base_url / model / vision_model / max_tokens / timeout）。改完必须重启进程才生效。
- 产物落 `outputs\jobs\<job_id>\out\`：整曲 `merged.musicxml`，单页 `page_00N.musicxml`。
- 起来了但不能用，多半是模型没配好：脚本第一步就 GET `/api/llm/config`，`enabled` 或 key 不对会直接报错退出，不会空跑半小时。想看权重状态：`GET /api/weights/status`。
- 没起来 / 起歪了：
  - `Get-NetTCPConnection -LocalPort 8000 -State Listen` 看有没有占着
  - `Stop-Process -Id <pid> -Force` 清掉旧的再起
  - 还不行就**去掉 `-WindowStyle Hidden` 前台跑一次**，看它自己打的错误

### 谱库服务（ms-po）

```powershell
node bin/po.mjs serve --no-open
```

- 监听 **7654**，跑的是 `dist/`：改了 `src/` 要 `npm run build` 再重启，接口行为才变。
- 端口占用/杀进程同上。

### 文件地址

| 东西 | 路径 |
| --- | --- |
| ms-po 仓库 | 本仓库（`node bin/po.mjs` 在仓库根执行） |
| ms-po 谱库存盘 | `C:\Users\zhlx\.ms-po\store.json` |
| NoteLens 安装目录 | `D:\app\NoteLens`（`runtime\python` 自带解释器，`app\server.py` 是服务本体） |
| 模型配置 | `D:\app\NoteLens\outputs\llm_config.json`（`enabled=true` / `base_url=https://open.bigmodel.cn/api/paas/v4` / `model=glm-5.4` / `max_tokens=16384` / `timeout=600`） |
| 智谱 token | `D:\app\NoteLens\outputs\.glm-token.txt`（明文，别进仓库或日志） |
| 识谱产物 | `D:\app\NoteLens\outputs\jobs\<id>\out\merged.musicxml`（整曲；`page_00N.musicxml` 是单页） |
| 本 skill 的脚本 | `.claude\skills\scan-to-mspo-score\scripts\`：`notelens-ocr.mjs`（识谱）、`import-to-mspo.mjs`（落盘）、`crop.ps1`（裁剪放大） |

脚本默认连 NoteLens `http://127.0.0.1:8000`（`NOTELENS_BASE` 可改）、ms-po `http://127.0.0.1:7654`（`MSPO_BASE` 可改）。

细节：`references/local-env.md`（配置 / API 形状 / 坑）、`references/notelens-api.md`（NoteLens Form 字段）、`references/mspo-score-format.md`（练习谱 JSON、degree/octave 换算）。

## 跑法

```powershell
# 1) 识谱：多页一次传进去（NoteLens 的 files 字段可多个）
node .claude\skills\scan-to-mspo-score\scripts\notelens-ocr.mjs "<页1>" "<页2>" --title "<谱名>"
#    → 打印 merged.musicxml 路径

# 2) 落盘：--bpm 必给（从原图谱头读到的速度）
node .claude\skills\scan-to-mspo-score\scripts\import-to-mspo.mjs "<merged.musicxml>" --title "<谱名>" --id <stable-id> --bpm 62
#    → 回报小节数 / 音数 / 调号 / bpm / 导出校验，并回读谱库确认真的写进去了

# 3) 打进随包内置谱（用户长期习惯：本地开发的谱子一律进包当默认，不能只留在本机 store）
node .claude\skills\scan-to-mspo-score\scripts\export-builtin.mjs
#    → 把 ~/.ms-po/store.json 的 musicScores 全量合并进 assets/ms-po/builtin-scores.json
#      （同 id 以 store 为准；新 id 追加）。提交时这个 JSON 必须一起 commit，部署后服务器才看得到。

# 4) 对着原图核对：升号个数、小节数、速度、首系统逐音
#    放大裁剪：powershell -File .claude\skills\scan-to-mspo-score\scripts\crop.ps1 -Src <图> -X .. -Y .. -W .. -H .. -S 6 -Name out.png
#    逐音比对：谱库里是简谱级数——degree 是「从主音字母起」的序号，octave 层以主音那层为 0
#              （换算规则见 references/mspo-score-format.md）
```

> 注意：`crop.ps1` 在本机 GDI+ 读某些 CDN 下载的 JPEG 会报 Out of memory；
> 改用 NoteLens 自带 Python + PIL 裁剪（`D:\app\NoteLens\runtime\python\python.exe`）。

落盘**只走 HTTP API**：ms-po 的 store 是文件，CLI 进程与常驻服务各持一份内存，CLI 落的盘会被服务进程写回覆盖。

## 不知道就会返工的坑

1. **调号要对着原图像素数**。识谱输出的 `<fifths>` 错过——曾把 E♭ 大调（3 个降号）读成 A♭（4 个降号），整首低一个半音。放大原图逐个数升号/降号，与 `<fifths>` 交叉验证，不一致以原图为准。
2. **NoteLens 不写 tempo**。速度从谱头读（♩=NN），用 `--bpm` 带进去；否则谱库 bpm 是空的，导出也丢速度（导出时会按 bpm 补一条 `<sound tempo>`）。
3. **ms-po 只有全局调号 + 全局 bpm**。中途转调、多段速度会被压平：音高仍然对（靠临时记号表示），速度只能取一个值。中段要按另一个速度练，只能拆曲或改数据。
4. **8va / 踏板 / 力度文字不进练习谱**。8va 段按写下来的音高弹（低八度）——`octave-shift` 留在原始 XML 里，练习谱不处理。
5. **多页谱一次识**。分页识再拼会小节号错位、跨页的延音线接不上。
6. **红笔手写标注会毁掉识谱**：几何引擎把红字当谱面元素 → 错行。发现带标注先跟用户确认能不能清掉。
7. **小节数对着原图数**：逐系统看每行开头的小节号 + 每行的空小节，当硬指标对，别只信识谱输出。
8. **`.ps1` 脚本里不能有中文**。PowerShell 5.1 按 ANSI 读无 BOM 的 `.ps1`，中文注释的乱码里会混进引号，把后面的代码吞进字符串——表现是 `Add-Type` 被吞掉，后面报一堆「找不到类型 [System.Drawing.Image]」。`.ps1` 一律纯 ASCII，或存成带 BOM 的 UTF-8。读文件内容用 Node `fs`（同样会按 GBK 显示乱码，文件未必坏）。
9. **改 ms-po 源码后 `npm run build` 再重启服务**（服务跑 `dist/`）。

## 跑完要确认的

- 谱面渲染出音符，升号数 / 拍号 / ♩= 与原图一致；谱库里的 id、调号、bpm、小节数、音数对得上。
- 播放：谱面滚动 + 下落音符 + 琴键高亮。
- 跟手：切到跟手模式弹一次——弹对才前进、弹错记错。
- **没逐音核过的段落要写进回报**，别让人以为整首都对。
- `assets/ms-po/builtin-scores.json` 已用 `export-builtin.mjs` 更新并随版本提交；
  只落本机 store 不算完成——服务器 / 新机器要靠包里的内置谱看到这首歌。
