#!/usr/bin/env bash
set -euo pipefail

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

PORT="${1:-8088}"
ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
DEPLOY_DIR="$ROOT_DIR/deploy"
SERVER_PID_FILE="$DEPLOY_DIR/.prototype-server.pid"
TUNNEL_PID_FILE="$DEPLOY_DIR/.public-tunnel.pid"
TUNNEL_LOG="$DEPLOY_DIR/public-tunnel.log"
URL_FILE="$DEPLOY_DIR/.public-tunnel.url"
CPOLAR_CFG="$HOME/.cpolar/cpolar.yml"

mkdir -p "$DEPLOY_DIR"

# 1. 检查 cpolar 是否已安装
if ! command -v cpolar >/dev/null 2>&1; then
  echo "未检测到 cpolar，请先安装 cpolar。"
  exit 1
fi

# 2. 首次使用引导绑定 authtoken
if ! [[ -f "$CPOLAR_CFG" ]] || ! grep -q "authtoken:" "$CPOLAR_CFG" 2>/dev/null; then
  echo "===================================================="
  echo "  首次使用需要绑定 cpolar 免费账号（仅需设置一次）"
  echo "  1. 打开 https://www.cpolar.com 注册并登录"
  echo "  2. 点击左侧「验证」，复制你的 authtoken"
  echo "===================================================="
  printf "请粘贴你的 authtoken 并按回车: "
  read -r TOKEN
  TOKEN="$(printf "%s" "$TOKEN" | tr -d '[:space:]')"
  if [[ -z "$TOKEN" ]]; then
    echo "未输入 authtoken，已取消。"
    exit 1
  fi
  cpolar authtoken "$TOKEN"
  echo "authtoken 已保存，正在启动公网通道..."
  echo ""
fi

# 3. 确保本地原型服务已启动
if ! [[ -f "$SERVER_PID_FILE" ]] || ! kill -0 "$(cat "$SERVER_PID_FILE")" 2>/dev/null; then
  cd "$ROOT_DIR"
  nohup python3 -m http.server "$PORT" --bind 0.0.0.0 > "$DEPLOY_DIR/prototype-server.log" 2>&1 < /dev/null &
  echo $! > "$SERVER_PID_FILE"
  sleep 0.5
fi

# 4. 若公网穿透已在运行，直接展示已有地址
if [[ -f "$TUNNEL_PID_FILE" ]] && kill -0 "$(cat "$TUNNEL_PID_FILE")" 2>/dev/null; then
  EXISTING_URL="$(cat "$URL_FILE" 2>/dev/null || true)"
  if [[ -n "$EXISTING_URL" ]]; then
    echo "===================================================="
    echo "  外网访问通道已在运行中（cpolar 国内直连）"
    echo "  公网访问地址: ${EXISTING_URL}"
    echo "===================================================="
    if command -v pbcopy >/dev/null 2>&1; then
      printf "%s" "$EXISTING_URL" | pbcopy
      echo "（已自动复制公网地址到剪贴板，可直接发给同事）"
    fi
    exit 0
  fi
fi

# 5. 启动 cpolar 后台穿透
: > "$TUNNEL_LOG"
rm -f "$URL_FILE"
nohup cpolar http -log=stdout "$PORT" > "$TUNNEL_LOG" 2>&1 < /dev/null &
TUNNEL_PID=$!
echo "$TUNNEL_PID" > "$TUNNEL_PID_FILE"

echo "正在建立 cpolar 国内公网 HTTPS 通道，请稍候..."
PUBLIC_URL=""
for _ in $(seq 1 40); do
  if ! kill -0 "$TUNNEL_PID" 2>/dev/null; then
    echo "公网通道启动失败，日志如下："
    tail -n 20 "$TUNNEL_LOG"
    rm -f "$TUNNEL_PID_FILE"
    exit 1
  fi
  PUBLIC_URL="$(grep -Eo 'https://[a-zA-Z0-9.-]+\.cpolar\.[a-z]+' "$TUNNEL_LOG" | head -n 1 || true)"
  if [[ -z "$PUBLIC_URL" ]]; then
    PUBLIC_URL="$(curl -s http://127.0.0.1:4040/api/tunnels 2>/dev/null | grep -Eo 'https://[a-zA-Z0-9.-]+\.cpolar\.[a-z]+' | head -n 1 || true)"
  fi
  if [[ -n "$PUBLIC_URL" ]]; then
    break
  fi
  sleep 0.5
done

if [[ -z "$PUBLIC_URL" ]]; then
  echo "获取公网地址超时，请查看日志: $TUNNEL_LOG"
  tail -n 20 "$TUNNEL_LOG"
  exit 1
fi

printf "%s" "$PUBLIC_URL" > "$URL_FILE"
echo "===================================================="
echo "  外网 HTTPS 通道已开启（cpolar 后台常驻）"
echo "  公网访问地址: ${PUBLIC_URL}"
echo "===================================================="
if command -v pbcopy >/dev/null 2>&1; then
  printf "%s" "$PUBLIC_URL" | pbcopy
  echo "（已自动复制公网地址到剪贴板，可直接粘贴发给外网同事）"
fi
echo ""
echo "你本机修改任意原型文件后，同事刷新即可看到最新效果。"
echo "关闭此窗口不会断开公网访问；演示结束后请双击「关闭公网访问.command」。"
