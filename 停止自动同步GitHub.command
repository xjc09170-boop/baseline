#!/bin/zsh
cd "$(dirname "$0")"
PID_FILE="deploy/auto-sync.pid"
LABEL="基线原型"

if [ -f "$PID_FILE" ]; then
  PID=$(cat "$PID_FILE" 2>/dev/null)
  if [ -n "$PID" ] && kill -0 "$PID" 2>/dev/null; then
    kill "$PID" 2>/dev/null
    rm -f "$PID_FILE"
    echo "🛑 [$LABEL] 已停止自动同步服务 (PID: $PID)"
    exit 0
  fi
  rm -f "$PID_FILE"
fi
echo "ℹ️ [$LABEL] 自动同步服务当前未运行"
