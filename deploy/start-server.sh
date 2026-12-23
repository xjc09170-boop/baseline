#!/usr/bin/env bash
set -euo pipefail

# 无 Docker / 无 Nginx 时的轻量兜底启动脚本（基于 Python 3 后台常驻）
PORT="${1:-8088}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
PID_FILE="$SCRIPT_DIR/.prototype-server.pid"
LOG_FILE="$SCRIPT_DIR/prototype-server.log"

case "${2:-start}" in
  stop)
    if [[ -f "$PID_FILE" ]]; then
      PID="$(cat "$PID_FILE")"
      if kill -0 "$PID" 2>/dev/null; then
        kill "$PID"
        echo "已停止服务 (PID: $PID)"
      fi
      rm -f "$PID_FILE"
    else
      echo "未找到运行中的服务"
    fi
    ;;
  status)
    if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
      echo "运行中 (PID: $(cat "$PID_FILE"), 端口: $PORT)"
    else
      echo "未运行"
    fi
    ;;
  start|*)
    if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
      echo "服务已在运行 (PID: $(cat "$PID_FILE"))"
      exit 0
    fi
    cd "$ROOT_DIR"
    nohup python3 -m http.server "$PORT" --bind 0.0.0.0 > "$LOG_FILE" 2>&1 &
    echo $! > "$PID_FILE"
    echo "原型服务已后台启动: http://$(hostname -I 2>/dev/null | awk '{print $1}' || echo '<服务器IP>'):${PORT}"
    echo "日志文件: $LOG_FILE"
    ;;
esac
