#!/bin/bash
# ============================================================
# 宝塔面板快速更新脚本
# 适用于已部署项目的代码更新
# ============================================================

set -Eeuo pipefail

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 获取项目路径
PROJECT_PATH=$(pwd)

echo ""
print_info "开始更新部署..."
echo ""

# 安装依赖
print_info "安装依赖..."
cd "${PROJECT_PATH}"
pnpm install

# 构建项目
print_info "构建项目..."
print_info "注意：构建可能需要 2-5 分钟，请耐心等待..."
export COZE_WORKSPACE_PATH="${PROJECT_PATH}"
export COZE_PROJECT_ENV="PROD"

# 后台运行构建并监控
pnpm build > /tmp/build.log 2>&1 &
local build_pid=$!
local dots=""
while kill -0 $build_pid 2>/dev/null; do
    sleep 5
    dots="${dots}."
    if [ ${#dots} -gt 10 ]; then
        dots=""
    fi
    printf "\r[INFO] 构建进行中%s" "$dots"
done
wait $build_pid

if [ $? -ne 0 ]; then
    print_error "构建失败，请查看日志："
    tail -n 30 /tmp/build.log
    exit 1
fi

print_success "构建完成"

# 重启服务
print_info "重启服务..."
pm2 restart toolbox-app

print_success "更新完成！"
print_info "查看日志：pm2 logs toolbox-app"
