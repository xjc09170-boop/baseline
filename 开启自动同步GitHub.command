#!/bin/zsh
cd "$(dirname "$0")"
mkdir -p deploy
PID_FILE="deploy/auto-sync.pid"
LOG_FILE="deploy/auto-sync.log"
LABEL="基线原型"
PAGES_URL="https://xjc09170-boop.github.io/baseline/"

if [ -f "$PID_FILE" ]; then
  OLD_PID=$(cat "$PID_FILE" 2>/dev/null)
  if [ -n "$OLD_PID" ] && kill -0 "$OLD_PID" 2>/dev/null; then
    echo "✅ [$LABEL] 自动同步服务已在运行中 (PID: $OLD_PID)"
    echo "🌐 线上地址: $PAGES_URL"
    echo "📄 日志文件: $PWD/$LOG_FILE"
    exit 0
  fi
fi

nohup python3 "$PWD/deploy/auto-sync-github.py" "$LABEL" >/dev/null 2>&1 &
sleep 1
NEW_PID=$(cat "$PID_FILE" 2>/dev/null)
echo "✅ [$LABEL] 已开启自动同步到 GitHub (PID: $NEW_PID)"
echo "📝 以后只要修改并保存原型文件，停止编辑 5 秒后会自动 git push。"
echo "🌐 固定线上地址: $PAGES_URL"
echo "📄 日志文件: $PWD/$LOG_FILE"
