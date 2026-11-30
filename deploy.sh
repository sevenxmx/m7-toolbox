#!/bin/bash
# ============================================================
# 宝塔面板一键部署脚本 - Next.js 工具箱项目
# ============================================================
# 使用方法：
#   1. 在宝塔面板中创建网站（纯静态或 Node.js 项目）
#   2. 上传此脚本到网站根目录
#   3. 执行：bash deploy.sh
#   4. 根据提示配置域名和端口
# ============================================================

set -Eeuo pipefail

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 打印函数
print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查是否以 root 运行
check_root() {
    if [[ $EUID -ne 0 ]]; then
        print_warning "建议使用 root 用户运行此脚本"
        print_info "如果不是 root 用户，请确保当前用户有 sudo 权限"
    fi
}

# 检查 Node.js 版本
check_nodejs() {
    print_info "检查 Node.js 环境..."
    
    if ! command -v node &> /dev/null; then
        print_error "未检测到 Node.js，正在安装 Node.js 20..."
        curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
        apt-get install -y nodejs
    fi
    
    NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
    if [[ $NODE_VERSION -lt 20 ]]; then
        print_error "Node.js 版本需要 >= 20，当前版本：$(node -v)"
        print_info "请升级 Node.js 版本"
        exit 1
    fi
    
    print_success "Node.js 版本：$(node -v)"
}

# 检查 pnpm
check_pnpm() {
    print_info "检查 pnpm..."
    
    if ! command -v pnpm &> /dev/null; then
        print_info "安装 pnpm..."
        npm install -g pnpm
    fi
    
    print_success "pnpm 版本：$(pnpm -v)"
}

# 检查 PM2
check_pm2() {
    print_info "检查 PM2..."
    
    if ! command -v pm2 &> /dev/null; then
        print_info "安装 PM2..."
        npm install -g pm2
    fi
    
    print_success "PM2 版本：$(pm2 -v)"
}

# 获取项目路径
get_project_path() {
    print_info "获取项目路径..."
    
    PROJECT_PATH=$(pwd)
    print_info "当前项目路径：${PROJECT_PATH}"
    
    read -p "确认使用此路径作为项目根目录？(Y/n): " confirm
    if [[ $confirm =~ ^[Nn]$ ]]; then
        read -p "请输入项目根目录路径: " PROJECT_PATH
        if [[ ! -d "$PROJECT_PATH" ]]; then
            print_error "目录不存在：${PROJECT_PATH}"
            exit 1
        fi
    fi
    
    cd "${PROJECT_PATH}"
    print_success "项目路径：${PROJECT_PATH}"
}

# 安装依赖
install_dependencies() {
    print_info "安装项目依赖..."
    
    cd "${PROJECT_PATH}"
    pnpm install
    
    print_success "依赖安装完成"
}

# 构建项目
build_project() {
    print_info "构建项目..."
    print_info "注意：首次构建可能需要 2-5 分钟，请耐心等待..."
    
    cd "${PROJECT_PATH}"
    
    # 设置环境变量
    export COZE_WORKSPACE_PATH="${PROJECT_PATH}"
    export COZE_PROJECT_ENV="PROD"
    
    # 执行构建（带超时和进度提示）
    local build_timeout=600  # 10 分钟超时
    local build_start=$(date +%s)
    
    print_info "开始构建，超时时间：${build_timeout}秒..."
    
    # 后台运行构建并监控
    pnpm build > /tmp/build.log 2>&1 &
    local build_pid=$!
    
    # 监控构建进度
    local dots=""
    while kill -0 $build_pid 2>/dev/null; do
        sleep 5
        dots="${dots}."
        if [ ${#dots} -gt 10 ]; then
            dots=""
        fi
        local elapsed=$(($(date +%s) - build_start))
        printf "\r[INFO] 构建进行中%s (%d秒)" "$dots" "$elapsed"
        
        # 检查超时
        if [ $elapsed -ge $build_timeout ]; then
            print_error "构建超时（${build_timeout}秒），请检查服务器性能或手动构建"
            print_info "查看构建日志：tail -n 50 /tmp/build.log"
            kill $build_pid 2>/dev/null
            exit 1
        fi
    done
    
    # 等待进程结束并获取退出码
    wait $build_pid
    local build_exit_code=$?
    
    if [ $build_exit_code -ne 0 ]; then
        print_error "构建失败，请查看日志："
        tail -n 30 /tmp/build.log
        exit 1
    fi
    
    print_success "项目构建完成（耗时 $(($(date +%s) - build_start)) 秒）"
}

# 配置端口
configure_port() {
    print_info "配置服务端口..."
    
    read -p "请输入服务端口（默认 5000）: " PORT
    PORT=${PORT:-5000}
    
    # 检查端口是否被占用
    if ss -tuln | grep -q ":${PORT} "; then
        print_warning "端口 ${PORT} 已被占用"
        read -p "是否继续使用此端口？(y/N): " use_port
        if [[ ! $use_port =~ ^[Yy]$ ]]; then
            read -p "请输入新的端口: " PORT
        fi
    fi
    
    export DEPLOY_RUN_PORT="${PORT}"
    print_success "服务端口：${PORT}"
}

# 配置域名
configure_domain() {
    print_info "配置域名..."
    
    read -p "请输入网站域名（多个域名用空格分隔）: " DOMAINS
    
    if [[ -z "$DOMAINS" ]]; then
        print_warning "未配置域名，将使用 IP 地址访问"
        DOMAINS=""
    else
        print_success "配置域名：${DOMAINS}"
    fi
}

# 配置 Nginx 反向代理
configure_nginx() {
    print_info "配置 Nginx 反向代理..."
    
    if [[ -z "$DOMAINS" ]]; then
        print_warning "未配置域名，跳过 Nginx 配置"
        print_info "请手动在宝塔面板中配置反向代理，将请求转发到 http://127.0.0.1:${PORT}"
        return
    fi
    
    # 获取第一个域名作为主域名
    MAIN_DOMAIN=$(echo $DOMAINS | awk '{print $1}')
    
    # Nginx 配置文件路径
    NGINX_CONF="/www/server/panel/vhost/nginx/${MAIN_DOMAIN}.conf"
    
    # 检查宝塔 Nginx 配置目录
    if [[ ! -d "/www/server/panel/vhost/nginx" ]]; then
        print_warning "未检测到宝塔 Nginx 配置目录"
        print_info "请手动配置 Nginx 反向代理"
        print_info "配置示例："
        cat << 'EOF'
server {
    listen 80;
    server_name your-domain.com;
    
    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF
        return
    fi
    
    # 生成 Nginx 配置
    cat > "${NGINX_CONF}" << EOF
server {
    listen 80;
    server_name ${DOMAINS};
    
    # 日志配置
    access_log /www/wwwlogs/${MAIN_DOMAIN}.log;
    error_log /www/wwwlogs/${MAIN_DOMAIN}.error.log;
    
    # 反向代理配置
    location / {
        proxy_pass http://127.0.0.1:${PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
        
        # 超时配置
        proxy_connect_timeout 60s;
        proxy_read_timeout 120s;
        proxy_send_timeout 60s;
    }
    
    # 静态资源缓存
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        proxy_pass http://127.0.0.1:${PORT};
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
EOF
    
    print_success "Nginx 配置文件已生成：${NGINX_CONF}"
    
    # 测试 Nginx 配置
    if command -v nginx &> /dev/null; then
        nginx -t
        if [[ $? -eq 0 ]]; then
            print_success "Nginx 配置测试通过"
            
            # 重载 Nginx
            nginx -s reload
            print_success "Nginx 已重载"
        else
            print_error "Nginx 配置测试失败，请检查配置文件"
        fi
    else
        print_warning "未检测到 nginx 命令，请在宝塔面板中重载 Nginx 配置"
    fi
}

# 启动服务
start_service() {
    print_info "启动服务..."
    
    cd "${PROJECT_PATH}"
    
    # 设置环境变量
    export COZE_WORKSPACE_PATH="${PROJECT_PATH}"
    export DEPLOY_RUN_PORT="${PORT}"
    export COZE_PROJECT_ENV="PROD"
    
    # 使用 PM2 启动服务
    pm2 delete toolbox-app 2>/dev/null || true
    
    pm2 start dist/server.js \
        --name toolbox-app \
        --env production \
        --max-memory-restart 512M \
        --log /www/wwwlogs/toolbox-app.log \
        --error /www/wwwlogs/toolbox-app-error.log
    
    # 保存 PM2 配置
    pm2 save
    
    # 设置 PM2 开机自启
    pm2 startup systemd -u root --hp /root
    pm2 save
    
    print_success "服务已启动"
    print_info "查看服务状态：pm2 status"
    print_info "查看服务日志：pm2 logs toolbox-app"
}

# 创建 .env 文件
create_env_file() {
    print_info "创建环境变量文件..."
    
    cd "${PROJECT_PATH}"
    
    if [[ ! -f ".env" ]]; then
        cat > .env << EOF
# 生产环境配置
COZE_PROJECT_ENV=PROD
DEPLOY_RUN_PORT=${PORT}

# 如果需要配置其他环境变量，请在此添加
# 例如：
# DATABASE_URL=postgresql://user:password@localhost:5432/dbname
# SUPABASE_URL=https://your-project.supabase.co
# SUPABASE_ANON_KEY=your-anon-key
EOF
        print_success "已创建 .env 文件"
    else
        print_warning ".env 文件已存在，跳过创建"
    fi
}

# 显示部署信息
show_deployment_info() {
    echo ""
    echo "============================================"
    print_success "部署完成！"
    echo "============================================"
    echo ""
    print_info "项目路径：${PROJECT_PATH}"
    print_info "服务端口：${PORT}"
    
    if [[ -n "$DOMAINS" ]]; then
        print_info "访问地址：http://${DOMAINS}"
    else
        print_info "访问地址：http://服务器IP:${PORT}"
    fi
    
    echo ""
    print_info "常用命令："
    echo "  查看服务状态：pm2 status"
    echo "  查看服务日志：pm2 logs toolbox-app"
    echo "  重启服务：pm2 restart toolbox-app"
    echo "  停止服务：pm2 stop toolbox-app"
    echo "  删除服务：pm2 delete toolbox-app"
    echo ""
    print_info "更新部署："
    echo "  1. 上传新代码到项目目录"
    echo "  2. 执行：bash deploy.sh"
    echo ""
    echo "============================================"
}

# 主函数
main() {
    echo ""
    echo "============================================"
    print_info "宝塔面板一键部署脚本"
    echo "============================================"
    echo ""
    
    # 检查环境
    check_root
    check_nodejs
    check_pnpm
    check_pm2
    
    # 获取项目路径
    get_project_path
    
    # 安装依赖
    install_dependencies
    
    # 构建项目
    build_project
    
    # 配置端口
    configure_port
    
    # 配置域名
    configure_domain
    
    # 创建环境变量文件
    create_env_file
    
    # 配置 Nginx
    configure_nginx
    
    # 启动服务
    start_service
    
    # 显示部署信息
    show_deployment_info
}

# 执行主函数
main "$@"
