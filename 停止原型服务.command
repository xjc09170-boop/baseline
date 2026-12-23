#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
PID_FILE="$ROOT_DIR/deploy/.prototype-server.pid"

if [[ -f "$PID_FILE" ]]; then
  PID="$(cat "$PID_FILE")"
  if kill -0 "$PID" 2>/dev/null; then
    kill "$PID"
    echo "已停止巡检智控平台原型服务 (PID: $PID)"
  else
    echo "服务未在运行（已清理过期 PID 文件）"
  fi
  rm -f "$PID_FILE"
else
  echo "当前没有运行中的原型服务。"
fi
