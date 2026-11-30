#!/bin/bash
set -Eeuo pipefail

PORT=5000
COZE_WORKSPACE_PATH="${COZE_WORKSPACE_PATH:-$(pwd)}"
DEPLOY_RUN_PORT="${DEPLOY_RUN_PORT:-${PORT}}"

cd "${COZE_WORKSPACE_PATH}"

kill_port_if_listening() {
    local port=$1
    local pids
    pids=$(ss -H -lntp 2>/dev/null | awk -v port="${port}" '$4 ~ ":"port"$"' | grep -o 'pid=[0-9]*' | cut -d= -f2 | paste -sd' ' - || true)
    if [[ -z "${pids}" ]]; then
      echo "Port ${port} is free."
      return
    fi
    echo "Port ${port} in use by PIDs: ${pids} (SIGTERM)"
    echo "${pids}" | xargs -I {} kill -15 {} 2>/dev/null || true
    sleep 2
    pids=$(ss -H -lntp 2>/dev/null | awk -v port="${port}" '$4 ~ ":"port"$"' | grep -o 'pid=[0-9]*' | cut -d= -f2 | paste -sd' ' - || true)
    if [[ -n "${pids}" ]]; then
      echo "Port ${port} still busy, forcing (SIGKILL): ${pids}"
      echo "${pids}" | xargs -I {} kill -9 {} 2>/dev/null || true
      sleep 1
    fi
    echo "Port ${port} cleared."
}

echo "=== 清理端口 ==="
kill_port_if_listening ${PORT}

echo "=== 启动 Next.js 服务 (端口 ${PORT}) ==="
PORT=${DEPLOY_RUN_PORT} pnpm tsx watch src/server.ts
