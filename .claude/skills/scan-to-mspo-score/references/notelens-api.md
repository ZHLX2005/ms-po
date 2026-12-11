# NoteLens 本地 API

服务在 `http://127.0.0.1:8000`。源码在 `D:\app\NoteLens\app\server.py`。

## 提交识谱 job

```
POST /api/jobs
Content-Type: multipart/form-data
```

文件字段：`files`（可多个，PDF 或图片）。

Form 字段（默认值取自 `server.py` 的 `create_job` 签名）：

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `detector` | `28m` | 谱线检测器；`2m` 只认两行谱表。整首钢琴谱用 `28m` |
| `merge_overlapping_staves` | `true` | 把上下行合成大谱表——**双手谱必须开着** |
| `enable_rhythm` | `true` | 节奏（时值）识别 |
| `enable_onset` | `true` | 起音点检测 |
| `enable_pos_fallback` | `true` | 位置兜底 |
| `enable_text_ocr` | `false` | 谱面文字 OCR。**保持 false**：说明文字会干扰识谱 |
| `strong_term_detection` | `false` | 术语自动识别 |
| `split_lines` | `{}` | 手动指定每页分行位置，留空自动 |
| `split_lines_notes_only` | `true` | 按音符切行 |
| `force_split_grand_staves` | `false` | 强制拆开大谱表。**保持 false**：要的就是合并成大谱表 |
| `enable_preprocess` | `false` | 预处理（歪斜纠偏等），拍照歪得厉害时可以开 |
| `page_workers` | `1` | 并行页数。多页长谱可调高，但会吃 API 额度 |

返回：`{"job_id": "xxxxxxxx", "total_pages": 3}`

## 查进度

```
GET /api/jobs/<job_id>
```

返回：`status`（`queued` / `running` / `done` / `error`）、`done_pages`、`total_pages`、
`message`、`result`。

`message` 里的中文是 UTF-8，PowerShell 控制台可能显示乱码——用 Node 读，别用 PowerShell。

## 产物

作业目录：`D:\app\NoteLens\outputs\jobs\<job_id>\out\`

- `merged.musicxml` — 整曲合并后的 MusicXML（**要的是这个**）
- `merged.raw.musicxml` — 合并前的原始备份
- `page_001.musicxml` … — 每页一个

## 其他可能有用的

| 端点 | 用途 |
| --- | --- |
| `GET /api/llm/config` | 看模型配置（key 会被掩码） |
| `POST /api/llm/config` | 改模型配置（body 是配置字段） |
| `POST /api/llm/test` | 测连通性 |
| `GET /api/weights/status` | 权重状态 |
| `POST /api/weights/download` | 下权重（源码运行时用；慢就换 hf-mirror.com） |

## 耗时预期

单页整首谱：几何引擎很快，**多模态模型读音高是主要开销**，通常几分钟到十几分钟。
多页长谱按页累加；`page_workers` 调高能并行，但 API 额度也按倍数走。

## 产物里不会有的东西

NoteLens 不产 tempo、也不产 8va / 踏板 / 力度文字的处理结果（原始 XML 里可能有
`<octave-shift>`，但练习谱不解释它）。补法见 SKILL.md 的「坑」。

---


