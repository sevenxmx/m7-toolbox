#!/bin/bash
# ============================================================
# M7助手 - 本地 → 线上 同步脚本
# 用法（在服务器上执行）：bash sync.sh
# 前提：服务器已安装 git，且 /www/wwwroot/tools 是 git 仓库
# ============================================================
set -Eeuo pipefail

PROJECT_DIR="${PROJECT_DIR:-/www/wwwroot/tools}"
PM2_NAME="${PM2_NAME:-toolbox-app}"

cd "$PROJECT_DIR"

echo "==> 1/4 拉取最新代码"
git fetch --all
git reset --hard origin/main

echo "==> 2/4 安装依赖（lockfile 有变化时）"
if git diff --name-only HEAD@{1} HEAD 2>/dev/null | grep -qE '^(pnpm-lock\.yaml|package\.json)$'; then
  pnpm install --prod=false
else
  echo "    依赖无变化，跳过"
fi

echo "==> 3/4 构建"
COZE_WORKSPACE_PATH="$PROJECT_DIR" COZE_PROJECT_ENV=PROD pnpm next build

echo "==> 4/4 重启服务"
pm2 restart "$PM2_NAME"
sleep 3
pm2 list | grep -E "$PM2_NAME" || true

echo ""
echo "==> 完成，实测："
curl -s -X POST "http://127.0.0.1:${DEPLOY_RUN_PORT:-5000}/api/video-parse" \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://www.bilibili.com/video/BV1Qapg66Eec"}' | head -c 200
echo ""
