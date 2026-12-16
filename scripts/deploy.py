#!/usr/bin/env python3
"""通过 SSH 把当前仓库的 ms-po 服务传到服务器并重启。

一条命令：本地构建 → 打包 dist/bin/assets → scp 上传 → 远端解包 + 按需装生产依赖
→ 写 systemd unit 与远端 .env（口令只走 stdin / 600 文件）→ 重启 → 健康检查。

配置全部来自仓库根的 .env（已在 .gitignore 里，不会进 git）：

    MS_PO_DEPLOY_HOST=47.110.80.47      # 服务器地址
    MS_PO_DEPLOY_PORT=8888              # 面板监听端口
    MS_PO_DEPLOY_PASSWORD=...           # 面板访问口令（面板登录用）

可选项（有默认值，一般不用写）：

    MS_PO_DEPLOY_USER=root
    MS_PO_DEPLOY_SSH_PORT=22
    MS_PO_DEPLOY_SSH_KEY=~/.ssh/id_ed25519   # 不给就用 ssh 自己的配置/agent
    MS_PO_DEPLOY_REMOTE_DIR=/opt/ms-po
    MS_PO_DEPLOY_SERVICE=ms-po

用法：

    python scripts/deploy.py                  # 构建 + 上传 + 重启 + 健康检查
    python scripts/deploy.py --skip-build     # 复用已有 dist/（本地已构建过）
    python scripts/deploy.py --dry-run        # 只打印将执行的动作，不连服务器

只依赖标准库 + 本机 OpenSSH（ssh / scp）。Python 3.8+。
"""

from __future__ import annotations

import argparse
import json
import os
import shlex
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAYLOAD = ("dist", "bin", "assets", "package.json", "package-lock.json")


# ---------------------------------------------------------------- 配置


def parse_dotenv(path: Path) -> dict[str, str]:
    """最小 .env 解析：KEY=VALUE，支持 # 注释、空行、首尾引号。"""
    values: dict[str, str] = {}
    if not path.exists():
        return values
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
            value = value[1:-1]
        values[key] = value
    return values


class Config:
    def __init__(self, env: dict[str, str]) -> None:
        merged = {**parse_dotenv(ROOT / ".env"), **{k: v for k, v in env.items() if k.startswith("MS_PO_")}}
        missing = [
            key
            for key in ("MS_PO_DEPLOY_HOST", "MS_PO_DEPLOY_PORT", "MS_PO_DEPLOY_PASSWORD")
            if not merged.get(key)
        ]
        if missing:
            raise SystemExit(
                "缺少配置: " + ", ".join(missing) + "\n请在仓库根创建 .env（参考 .env.example）"
            )
        self.host = merged["MS_PO_DEPLOY_HOST"]
        self.port = int(merged["MS_PO_DEPLOY_PORT"])
        self.password = merged["MS_PO_DEPLOY_PASSWORD"]
        self.user = merged.get("MS_PO_DEPLOY_USER") or "root"
        self.ssh_port = int(merged.get("MS_PO_DEPLOY_SSH_PORT") or 22)
        self.ssh_key = os.path.expanduser(merged.get("MS_PO_DEPLOY_SSH_KEY") or "")
        self.remote_dir = merged.get("MS_PO_DEPLOY_REMOTE_DIR") or "/opt/ms-po"
        self.service = merged.get("MS_PO_DEPLOY_SERVICE") or "ms-po"

    # ---- 外部命令参数 ----

    def ssh_base(self) -> list[str]:
        cmd = [
            "ssh",
            "-o",
            "BatchMode=yes",
            "-o",
            "ConnectTimeout=15",
            "-p",
            str(self.ssh_port),
        ]
        if self.ssh_key:
            cmd += ["-i", self.ssh_key]
        return cmd + [f"{self.user}@{self.host}"]

    def scp_base(self) -> list[str]:
        cmd = ["scp", "-o", "BatchMode=yes", "-o", "ConnectTimeout=15", "-P", str(self.ssh_port)]
        if self.ssh_key:
            cmd += ["-i", self.ssh_key]
        return cmd

    def target(self) -> str:
        return f"{self.user}@{self.host}"


# ---------------------------------------------------------------- 执行


class Runner:
    def __init__(self, dry_run: bool) -> None:
        self.dry_run = dry_run

    def run(self, cmd: list[str], *, input_text: str | None = None, check: bool = True) -> subprocess.CompletedProcess[str]:
        shown = " ".join(shlex.quote(c) for c in cmd)
        if input_text is not None:
            shown += "   < stdin"
        print("  $ " + shown)
        if self.dry_run:
            return subprocess.CompletedProcess(cmd, 0, "", "")
        proc = subprocess.run(
            cmd,
            # 必须走 bytes：Windows 的文本模式会把 stdin 的 "\n" 翻成 "\r\n"，
            # 远端 bash 读到 CRLF 会报 `set: pipefail: invalid option name`。
            input=input_text.encode("utf-8") if input_text is not None else None,
            capture_output=True,
        )
        stdout = proc.stdout.decode("utf-8", "replace")
        stderr = proc.stderr.decode("utf-8", "replace")
        proc.stdout, proc.stderr = stdout, stderr
        if stdout.strip():
            for line in stdout.rstrip().splitlines()[-40:]:
                print("    " + line)
        if check and proc.returncode != 0:
            if stderr.strip():
                print(stderr.rstrip(), file=sys.stderr)
            raise SystemExit(f"命令失败（退出码 {proc.returncode}）: {shown}")
        return proc


def log(title: str) -> None:
    print(f"\n== {title}")


def use_utf8_console() -> None:
    """Windows 控制台默认 GBK，npm 构建输出里的 ✓ / 中文会炸在 print 上。"""
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if reconfigure is not None:
            try:
                reconfigure(encoding="utf-8", errors="replace")
            except (ValueError, OSError):
                pass


def build_payload(runner: Runner, skip_build: bool) -> Path:
    """本地构建并打成 tar.gz；返回本地包路径。"""
    log("本地构建")
    if skip_build:
        print("  --skip-build：复用现有 dist/")
    else:
        npm = "npm.cmd" if os.name == "nt" else "npm"
        runner.run([npm, "run", "build"], check=True)

    for rel in ("dist/web/public/index.html", "bin/po.mjs", "assets"):
        if not (ROOT / rel).exists():
            raise SystemExit(f"构建产物缺失: {rel}（不要跳过构建，先跑 npm run build）")

    log("打包上传内容")
    tmp = Path(tempfile.gettempdir()) / f"ms-po-deploy-{int(time.time())}.tar.gz"
    if runner.dry_run:
        print(f"  tar: {', '.join(PAYLOAD)} → {tmp}")
        return tmp
    with tarfile.open(tmp, "w:gz") as tar:
        for rel in PAYLOAD:
            src = ROOT / rel
            if not src.exists():
                raise SystemExit(f"打包项不存在: {rel}")
            tar.add(src, arcname=rel)
    print(f"  {tmp.name}（{tmp.stat().st_size / 1024 / 1024:.1f} MB）")
    return tmp


def remote_install(runner: Runner, cfg: Config, local_archive: Path) -> None:
    log("上传")
    remote_archive = f"/tmp/{local_archive.name}"
    runner.run(cfg.scp_base() + [str(local_archive), f"{cfg.target()}:{remote_archive}"])

    log("远端解包 / 依赖")
    q_dir = shlex.quote(cfg.remote_dir)
    q_archive = shlex.quote(remote_archive)
    script = f"""set -euo pipefail
mkdir -p {q_dir}
cd {q_dir}
# 先解到同分区的临时目录再替换：解包失败时线上 dist 仍然是旧的，服务不会挂在半截
staging=$(mktemp -d .deploy.XXXXXX)
tar -xzf {q_archive} -C "$staging"
rm -rf dist bin assets
mv -f "$staging"/* .
rmdir "$staging"
rm -f {q_archive}
npm_bin=$(command -v npm || true)
if [ -z "$npm_bin" ]; then echo "远端找不到 npm（需要 Node.js/npm）" >&2; exit 1; fi
current_lock=$(sha256sum package-lock.json | cut -d' ' -f1)
previous_lock=$(cat .lock.sha256 2>/dev/null || true)
if [ ! -d node_modules ] || [ "$current_lock" != "$previous_lock" ]; then
  "$npm_bin" ci --omit=dev --no-audit --no-fund
  echo "$current_lock" > .lock.sha256
else
  echo "依赖未变，跳过 npm ci"
fi
"""
    runner.run(cfg.ssh_base() + ["bash -s"], input_text=script)


def write_remote_env(runner: Runner, cfg: Config) -> None:
    """口令只经 stdin 落到 600 文件；远端 unit 用 EnvironmentFile 读取。"""
    log("写远端 .env")
    q_dir = shlex.quote(cfg.remote_dir)
    script = f"""set -euo pipefail
umask 077
cat > {q_dir}/.env <<'MS_PO_ENV_EOF'
MS_PO_PASSWORD={cfg.password}
MS_PO_ENV_EOF
chmod 600 {q_dir}/.env
"""
    runner.run(cfg.ssh_base() + ["bash -s"], input_text=script)


def detect_node(runner: Runner, cfg: Config) -> str:
    log("远端 node")
    proc = runner.run(cfg.ssh_base() + ["bash -lc 'command -v node || true'"], check=False)
    if runner.dry_run:
        return "/usr/bin/node"
    node = proc.stdout.strip().splitlines()[-1] if proc.stdout.strip() else ""
    if not node:
        raise SystemExit("远端找不到 node（需要 Node.js 18+）")
    print("  " + node)
    return node


def write_unit(runner: Runner, cfg: Config, node: str) -> None:
    log("写 systemd unit")
    unit = f"""[Unit]
Description=ms-po 乐理学习工作台（Web）
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory={cfg.remote_dir}
# 口令只放在 /opt/ms-po/.env（600），不进 unit 文件也不进 git
EnvironmentFile={cfg.remote_dir}/.env
Environment=NODE_ENV=production
ExecStart={node} {cfg.remote_dir}/bin/po.mjs serve --host 0.0.0.0 --port {cfg.port} --no-open
Restart=always
RestartSec=3
StandardOutput=append:/var/log/{cfg.service}.log
StandardError=append:/var/log/{cfg.service}.log

[Install]
WantedBy=multi-user.target
"""
    path = f"/etc/systemd/system/{cfg.service}.service"
    script = f"""set -euo pipefail
umask 022
cat > {path} <<'MS_PO_UNIT_EOF'
{unit}MS_PO_UNIT_EOF
# serve 启动日志会打印口令，日志文件别让其他用户读
touch /var/log/{cfg.service}.log
chmod 600 /var/log/{cfg.service}.log
systemctl daemon-reload
systemctl enable {cfg.service} >/dev/null
"""
    runner.run(cfg.ssh_base() + ["bash -s"], input_text=script)


def restart_service(runner: Runner, cfg: Config) -> None:
    log("重启服务")
    runner.run(cfg.ssh_base() + [f"systemctl restart {cfg.service} && sleep 2 && systemctl is-active {cfg.service}"])
    runner.run(
        cfg.ssh_base() + [f"ss -lntp 2>/dev/null | grep ':{cfg.port} ' || true"],
        check=False,
    )


def health_check(cfg: Config) -> None:
    log("健康检查")
    base = f"http://{cfg.host}:{cfg.port}"

    def request(url: str, data: dict[str, str] | None = None, headers: dict[str, str] | None = None):
        body = json.dumps(data).encode("utf-8") if data is not None else None
        req = urllib.request.Request(url, data=body, headers=headers or {})
        if body is not None:
            req.add_header("content-type", "application/json")
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, resp.read()

    last_error: Exception | None = None
    for attempt in range(1, 11):
        try:
            status, body = request(base + "/")
            if status == 200 and b"<html" in body.lower():
                print(f"  面板页面 200（{base}/，{len(body)} 字节）")
                break
            last_error = RuntimeError(f"面板返回 HTTP {status}")
        except (urllib.error.URLError, OSError) as err:
            last_error = err
        time.sleep(2)
    else:
        raise SystemExit(f"面板不可达: {base}（{last_error}）")

    status, body = request(
        base + "/api/auth/login",
        {"password": cfg.password},
        {"content-type": "application/json"},
    )
    payload = json.loads(body.decode("utf-8"))
    if not payload.get("ok") or not payload.get("data", {}).get("token"):
        raise SystemExit(f"口令登录失败: {payload}")
    token = payload["data"]["token"]
    print("  口令登录 OK（已换到令牌）")

    status, body = request(base + "/api/auth/state", headers={"authorization": "Bearer " + token})
    payload = json.loads(body.decode("utf-8"))
    if not payload.get("ok"):
        raise SystemExit(f"带令牌访问接口失败: {payload}")
    print("  带令牌访问接口 OK")

    print(f"\n部署完成：{base}/")


# ---------------------------------------------------------------- 入口


def main(argv: list[str]) -> int:
    use_utf8_console()
    parser = argparse.ArgumentParser(description="通过 SSH 上传并重启 ms-po 服务")
    parser.add_argument("--skip-build", action="store_true", help="跳过本地 npm run build，直接用现有 dist/")
    parser.add_argument("--dry-run", action="store_true", help="只打印将执行的动作，不连服务器")
    args = parser.parse_args(argv)

    if not (ROOT / ".env").exists():
        print("提示：仓库根没有 .env，将只使用环境变量（可参考 .env.example）", file=sys.stderr)

    cfg = Config(dict(os.environ))
    runner = Runner(args.dry_run)

    print(f"目标: {cfg.user}@{cfg.host}:{cfg.ssh_port}  端口 {cfg.port}  目录 {cfg.remote_dir}  服务 {cfg.service}")

    if not args.dry_run:
        log("SSH 连通性")
        runner.run(cfg.ssh_base() + ["true"])

    archive = build_payload(runner, args.skip_build)
    try:
        remote_install(runner, cfg, archive)
        write_remote_env(runner, cfg)
        node = detect_node(runner, cfg)
        write_unit(runner, cfg, node)
        restart_service(runner, cfg)
        if args.dry_run:
            print("\n（dry-run）未执行真实部署")
            return 0
        health_check(cfg)
    finally:
        if not args.dry_run and archive.exists():
            archive.unlink()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
