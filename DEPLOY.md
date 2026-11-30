# 宝塔面板部署指南

## 📋 部署前准备

### 1. 服务器要求
- 操作系统：Ubuntu 20.04+ / CentOS 7+ / Debian 10+
- 内存：建议 2GB 以上
- 磁盘：建议 20GB 以上
- 已安装宝塔面板（推荐最新版本）

### 2. 宝塔面板配置
1. 登录宝塔面板
2. 安装以下软件：
   - Nginx（推荐 1.24+）
   - Node.js 20（通过宝塔软件商店安装）
   - PM2 管理器（通过宝塔软件商店安装）

## 🚀 快速部署

### 方式一：一键部署脚本（推荐）

```bash
# 1. 上传项目到服务器
# 可以通过宝塔文件管理器上传，或使用 git clone

# 2. 进入项目目录
cd /www/wwwroot/your-project

# 3. 执行部署脚本
bash deploy.sh
```

脚本会自动完成：
- ✅ 检查 Node.js 环境（自动安装 Node.js 20）
- ✅ 安装 pnpm 包管理器
- ✅ 安装 PM2 进程管理器
- ✅ 安装项目依赖
- ✅ 构建 Next.js 项目
- ✅ 配置服务端口
- ✅ 配置 Nginx 反向代理
- ✅ 启动服务并设置开机自启

### 方式二：手动部署

#### 1. 安装环境

```bash
# 安装 Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

# 安装 pnpm
npm install -g pnpm

# 安装 PM2
npm install -g pm2
```

#### 2. 部署项目

```bash
# 进入项目目录
cd /www/wwwroot/your-project

# 安装依赖
pnpm install

# 构建项目
export COZE_WORKSPACE_PATH=$(pwd)
export COZE_PROJECT_ENV="PROD"
pnpm build

# 启动服务
export DEPLOY_RUN_PORT=5000
pm2 start dist/server.js --name toolbox-app --env production
pm2 save
pm2 startup systemd -u root --hp /root
```

#### 3. 配置 Nginx

在宝塔面板中：
1. 点击「网站」→「添加站点」
2. 填写域名，选择「纯静态」
3. 点击站点设置 →「反向代理」
4. 添加反向代理：
   - 代理名称：toolbox
   - 目标 URL：`http://127.0.0.1:5000`
   - 发送域名：`$host`

或手动编辑 Nginx 配置：

```nginx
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
```

## 🔄 更新部署

### 使用更新脚本（推荐）

```bash
cd /www/wwwroot/your-project
bash update.sh
```

### 手动更新

```bash
cd /www/wwwroot/your-project

# 拉取最新代码（如果使用 git）
git pull

# 安装依赖
pnpm install

# 重新构建
export COZE_WORKSPACE_PATH=$(pwd)
export COZE_PROJECT_ENV="PROD"
pnpm build

# 重启服务
pm2 restart toolbox-app
```

##  服务管理

### PM2 常用命令

```bash
# 查看服务状态
pm2 status

# 查看服务日志
pm2 logs toolbox-app

# 实时日志
pm2 logs toolbox-app --lines 100

# 重启服务
pm2 restart toolbox-app

# 停止服务
pm2 stop toolbox-app

# 启动服务
pm2 start toolbox-app

# 删除服务
pm2 delete toolbox-app

# 查看监控面板
pm2 monit
```

### 日志位置

- 应用日志：`/www/wwwlogs/toolbox-app.log`
- 错误日志：`/www/wwwlogs/toolbox-app-error.log`
- Nginx 日志：`/www/wwwlogs/your-domain.log`

##  环境变量配置

编辑项目根目录的 `.env` 文件：

```bash
# 生产环境配置
COZE_PROJECT_ENV=PROD
DEPLOY_RUN_PORT=5000

# 数据库配置（如果使用）
# DATABASE_URL=postgresql://user:password@localhost:5432/dbname

# Supabase 配置（如果使用）
# SUPABASE_URL=https://your-project.supabase.co
# SUPABASE_ANON_KEY=your-anon-key
```

修改后重启服务：

```bash
pm2 restart toolbox-app
```

## 🔒 SSL 证书配置

### 使用宝塔面板自动配置

1. 在宝塔面板中点击「网站」
2. 找到你的站点，点击「设置」
3. 点击「SSL」
4. 选择「Let's Encrypt」免费证书
5. 勾选域名，点击「申请」
6. 开启「强制 HTTPS」

### 手动配置

```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;
    
    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;
    
    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}

# HTTP 重定向到 HTTPS
server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$server_name$request_uri;
}
```

## 🐛 常见问题

### 1. 端口被占用

```bash
# 查看端口占用
ss -tuln | grep 5000

# 修改端口
export DEPLOY_RUN_PORT=3000
pm2 restart toolbox-app
```

### 2. 构建失败

```bash
# 清理依赖
rm -rf node_modules
rm pnpm-lock.yaml

# 重新安装
pnpm install

# 重新构建
pnpm build
```

### 3. 服务无法启动

```bash
# 查看详细日志
pm2 logs toolbox-app --err

# 检查 Node.js 版本
node -v

# 检查依赖是否完整
pnpm install
```

### 4. Nginx 502 错误

```bash
# 检查服务是否运行
pm2 status

# 检查端口是否正确
ss -tuln | grep 5000

# 检查 Nginx 配置
nginx -t

# 重载 Nginx
nginx -s reload
```

### 5. 内存不足

```bash
# 查看内存使用
free -h

# 限制 PM2 内存使用
pm2 restart toolbox-app --max-memory-restart 512M
```

## 📝 项目结构

```
your-project/
── deploy.sh          # 一键部署脚本
├── update.sh          # 快速更新脚本
├── .env               # 环境变量配置
├── dist/              # 构建输出目录
│   └── server.js      # 生产环境服务端文件
├── src/               # 源代码目录
├── public/            # 静态资源目录
└── package.json       # 项目依赖配置
```

## 📞 技术支持

如遇到问题，请检查：
1. 服务日志：`pm2 logs toolbox-app`
2. Nginx 日志：`/www/wwwlogs/your-domain.error.log`
3. 系统日志：`journalctl -u pm2-root`

---

**提示**：建议定期备份项目代码和数据库（如果使用）。
