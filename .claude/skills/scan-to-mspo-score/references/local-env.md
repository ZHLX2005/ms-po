# 本机环境：路径 / 端口 / 配置 / API / 坑

> 这份表记的是**开发这套流程时这台机器**的实况。换机器逐条核对；路径写死的地方就是最容易失效的地方。

## 路径

| 用途 | 路径 |
| --- | --- |
| ms-po 仓库 | 本仓库（`D:\a_js\js_proj\ms-po`） |
| ms-po 谱库存盘 | `C:\Users\zhlx\.ms-po\store.json` |
| NoteLens 安装目录 | `D:\app\NoteLens` |
| NoteLens 模型配置 | `D:\app\NoteLens\outputs\llm_config.json` |
| 智谱 token | `D:\app\NoteLens\outputs\.glm-token.txt` |
| 识谱产物 | `D:\app\NoteLens\outputs\jobs\<job_id>\out\`（`merged.musicxml` 整曲 / `page_00N.musicxml` 单页） |

## 服务

### NoteLens（识谱，端口 8000）

```powershell
Start-Process -FilePath "D:\app\NoteLens\NoteLens.exe" -WorkingDirectory "D:\app\NoteLens" -WindowStyle Hidden
```

- GUI 壳（WebView2）拉起自带 Python 服务（`runtime\python` + `app\server.py`），**不用另装环境**。
- 自带 Copista 权重与 SoundFont；权重没就绪时请求返回 409（`GET /api/weights/status` 看状态，源码运行时才需要另外下载权重）。
- **启动时读** `outputs\llm_config.json`，改完必须重启进程。
- 产物 `outputs\jobs\<job_id>\out\`：`merged.musicxml` 整曲 / `page_00N.musicxml` 单页；中间产物在 `outputs\step2_roster\`。
- 起不来：查端口 → 杀旧进程 → 去掉 `-WindowStyle Hidden` 前台跑一次看它自己打的错误。

### ms-po（谱库，端口 7654）

```powershell
node bin/po.mjs serve --no-open
```

- 在仓库根执行；跑 `dist/`：改了 `src/` 要 `npm run build` 再重启，接口行为才变。

```powershell
Get-NetTCPConnection -LocalPort 8000 -State Listen   # 查占用（7654 同理）
Stop-Process -Id <pid> -Force                         # 杀进程
```

## NoteLens 模型配置

`D:\app\NoteLens\outputs\llm_config.json` 关键字段：

```json
{
  "enabled": true,
  "base_url": "https://open.bigmodel.cn/api/paas/v4",
  "api_key": "<token>",
  "model": "glm-5.4",
  "vision_model": "glm-5.4",
  "timeout": 600,
  "max_tokens": 16384,
  "step4_quality_preset": "high"
}
```

- 只走 OpenAI 兼容的 `/chat/completions`；智谱的 Anthropic 端点（`/api/anthropic`）在 NoteLens 里用不了。
- `max_tokens` 给足：8192 会把识谱输出截断；`timeout` 600：单页可能要好几分钟。
- 改完配置重启 `NoteLens.exe`。

## ms-po HTTP API

| 动作 | 请求 |
| --- | --- |
| 导入 | `POST /api/music-practice/scores/import-xml`　`{ xml, id?, title?, source? }` |
| 保存 / 改字段 | `POST /api/music-practice/scores`　`{ score: {...} }` —— **必须包一层**，裸对象报 INVALID_INPUT |
| 列表 | `GET /api/music-practice/scores`　→ `{ ok, data: { scores: [...] } }` |
| 导出 | `GET /api/music-practice/scores/export-xml?id=<id>`　→ `{ xml, bytes, original }` |

`node bin/po.mjs score …` 之类的 CLI **不要用来落盘**：CLI 进程与常驻服务各持一份 store 内存，CLI 刚落的盘会被服务进程下一次写回覆盖掉（谱「凭空消失」）。落盘一律打服务 API。

## 踩过的坑

1. **store 双进程竞态** —— 见上，这是本机最容易踩的坑。
2. **升号/降号个数极易看错** —— 必须对着放大后的原图数，并与 `<fifths>` 交叉验证。凭肉眼数是错的来源。
3. **NoteLens 不写 tempo** —— 导入后 bpm 为空是正常的，从谱头读出 ♩=NN 再补。
4. **红笔手写标注会被当成谱面元素** —— 几何引擎按像素找谱线与音符，识谱前先确认。
5. **PowerShell 5.1 按 ANSI 读无 BOM 的文件** —— 两个后果：
   - `Get-Content` 读 UTF-8 文本会显示乱码（**不代表文件坏了**，判断用 Node `fs` 读）。
   - **`.ps1` 里有中文更危险**：乱码里会混进引号，把后面的代码吞进字符串。
     实测：`Add-Type -AssemblyName System.Drawing` 被吞 → 后面报一堆「找不到类型 [System.Drawing.Image]」，
     看起来像缺程序集，实际是解析被破坏。`.ps1` 一律纯 ASCII，或存成带 BOM 的 UTF-8。
   同理，`.ps1` 里不要写中文路径字面量（会乱码），用通配符定位文件。
6. **Node 必须 18+** —— 脚本用了内置 `fetch` / `FormData` / `Blob`。
7. **谱库里可能有同 id 的旧误读版本** —— 导入按 id 覆盖；回报里说明覆盖了旧版。
8. **改 ms-po 源码后不 build 不重启** —— 服务跑 `dist/`，接口行为不变，看起来像「代码改了没生效」。

## 放大裁剪原图（核对用）

```powershell
powershell -File .claude\skills\scan-to-mspo-score\scripts\crop.ps1 -Src <图> -X 100 -Y 225 -W 180 -H 80 -S 6 -Name out.png
```

`-Src` 原图、`-X/-Y` 起点、`-W/-H` 区域、`-S` 放大倍数、`-Name` 文件名、
`-OutDir` 输出目录（默认 `%TEMP%\mspo-scratch\`，不往仓库里写临时图）。
一次 crop 存一张，别在一个脚本里连续存多张（后面的会丢）。
