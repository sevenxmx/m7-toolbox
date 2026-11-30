#  宝塔面板部署脚本

本项目提供了一键部署到宝塔面板的完整解决方案。

## 📦 文件说明

- `deploy.sh` - 一键部署脚本（首次部署使用）
- `update.sh` - 快速更新脚本（代码更新使用）
- `DEPLOY.md` - 详细部署文档

##  快速开始

### 首次部署

```bash
# 1. 上传项目到服务器
# 2. 进入项目目录
cd /www/wwwroot/your-project

# 3. 执行部署
bash deploy.sh
```

**注意**：首次构建可能需要 **3-10 分钟**（取决于服务器性能），脚本会显示进度提示。如果长时间无响应，请查看 `/tmp/build.log` 了解构建进度。

### 更新代码

```bash
cd /www/wwwroot/your-project
bash update.sh
```

## 📋 详细文档

请查看 [DEPLOY.md](./DEPLOY.md) 获取完整的部署指南，包括：

- 环境准备
- 手动部署步骤
- Nginx 配置
- SSL 证书配置
- 服务管理命令
- 常见问题解决

## 🔧 技术要求

- Node.js 20+
- pnpm 9+
- PM2（进程管理）
- Nginx（反向代理）

## 📞 问题反馈

如遇到部署问题，请查看：
1. 服务日志：`pm2 logs toolbox-app`
2. 详细文档：[DEPLOY.md](./DEPLOY.md)
