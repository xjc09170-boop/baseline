#!/bin/zsh
cd "$(dirname "$0")"
LABEL="基线原型"
PAGES_URL="https://xjc09170-boop.github.io/baseline/"

echo "🚀 正在同步 [$LABEL] 到 GitHub..."
if python3 "$PWD/deploy/auto-sync-github.py" "$LABEL" --once; then
  echo "✅ 同步完成！约 1 分钟后线上生效：$PAGES_URL"
else
  echo "❌ 同步失败，请查看 deploy/auto-sync.log"
fi
