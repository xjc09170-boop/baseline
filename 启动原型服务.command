#!/usr/bin/env bash
set -euo pipefail

PORT="${1:-8088}"
ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
PID_FILE="$ROOT_DIR/deploy/.prototype-server.pid"
LOG_FILE="$ROOT_DIR/deploy/prototype-server.log"

get_lan_ip() {
  local ip=""
  if command -v ipconfig >/dev/null 2>&1; then
    ip="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
  fi
  if [[ -z "$ip" ]] && command -v hostname >/dev/null 2>&1; then
    ip="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
  fi
  echo "${ip:-127.0.0.1}"
}

LAN_IP="$(get_lan_ip)"
URL="http://${LAN_IP}:${PORT}"

if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "=========================================="
  echo "  巡检智控平台原型服务已在运行中！"
  echo "  局域网访问地址: ${URL}"
  echo "  本机访问地址:   http://127.0.0.1:${PORT}"
  echo "=========================================="
else
  mkdir -p "$ROOT_DIR/deploy"
  cd "$ROOT_DIR"
  nohup python3 -m http.server "$PORT" --bind 0.0.0.0 > "$LOG_FILE" 2>&1 < /dev/null &
  echo $! > "$PID_FILE"
  sleep 0.5
  echo "=========================================="
  echo "  巡检智控平台原型服务已启动（后台常驻）"
  echo "  局域网访问地址: ${URL}"
  echo "  本机访问地址:   http://127.0.0.1:${PORT}"
  echo "=========================================="
fi

if command -v pbcopy >/dev/null 2>&1; then
  printf "%s" "$URL" | pbcopy
  echo "（已自动复制局域网地址到剪贴板，可直接粘贴发给开发）"
fi

echo ""
echo "关闭此窗口不会停止服务；如需停止请双击「停止原型服务.command」。"
