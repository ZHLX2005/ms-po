---
title: "CLI 与端口"
kicker: "09 · 一条命令"
summary: "serve / health / routes / help，以及端口顺延与 dev 代理。"
---

# CLI 与端口

```bash
npx ms-po serve          # 默认 7654，自动开浏览器
npx ms-po serve --port 7660 --no-open
npx ms-po health --json  # 自检
npx ms-po routes --json  # 命令表（CLI ↔ HTTP）
npx ms-po help music     # 模块级帮助
```

## 约定

- 端口被占时会自动顺延；`serve` 只复用「本项目」的面板，不会误连别的服务。
- 开发期：`npm run dev`，Vite 在 7655 代理到 7654。
- 每个面板按钮都有对应命令，agent 可加 `--json` 读取结构化结果。
