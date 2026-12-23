#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
DEPLOY_DIR="$ROOT_DIR/deploy"
TUNNEL_PID_FILE="$DEPLOY_DIR/.public-tunnel.pid"
URL_FILE="$DEPLOY_DIR/.public-tunnel.url"

if [[ -f "$TUNNEL_PID_FILE" ]]; then
  PID="$(cat "$TUNNEL_PID_FILE")"
  if kill -0 "$PID" 2>/dev/null; then
    kill "$PID"
    echo "已关闭公网访问通道 (PID: $PID)"
  else
    echo "公网通道未在运行（已清理过期状态）"
  fi
  rm -f "$TUNNEL_PID_FILE" "$URL_FILE"
else
  echo "当前没有开启中的公网访问通道。"
fi
echo "（提示：本地局域网访问不受影响，如需全部停止请双击「停止原型服务.command」）"
