# Git 本地开发 → 线上同步指南

## 架构

```
本地 D:\SEVENWORK\dsh\projects          GitHub 私有仓库           服务器 /www/wwwroot/tools
        │                                     │                              │
        │  git push                           │                              │
        └────────────────────────────────────►│                              │
                                              │  git pull（宝塔「终端」或 sync.sh）
                                              └─────────────────────────────►│
                                                                             │ pnpm next build
                                                                             │ pm2 restart toolbox-app
```

`.env.local`（含 DOUYIN_COOKIE）**不进仓库**，本地和服务器各存一份。

---

## 一、首次配置（只做一次）

### 1. 本地：建仓库并推到 GitHub

```powershell
cd D:\SEVENWORK\dsh\projects
git remote add origin https://github.com/<你的用户名>/m7-toolbox.git
git push -u origin main
```

> 仓库建议设为 **Private**：代码里包含抖音签名实现。

### 2. 服务器：克隆成 git 仓库

先备份现有目录，再克隆（保留 `.env.local`）：

```bash
cd /www/wwwroot
mv tools tools.bak-$(date +%Y%m%d)
git clone https://github.com/<你的用户名>/m7-toolbox.git tools
cp tools.bak-*/\.env.local tools/.env.local   # 把 Cookie 带过来
cd tools && pnpm install
```

服务器还要配好 git 身份（否则无法 pull）：

```bash
git config --global user.name "server"
git config --global user.email "server@local"
```

私有仓库二选一：
- **HTTPS + Token**：GitHub → Settings → Developer settings → Personal access tokens，勾 `repo`，clone 时密码填 token
- **SSH**：服务器执行 `ssh-keygen -t ed25519`，把 `~/.ssh/id_ed25519.pub` 加到 GitHub → SSH keys，clone 用 `git@github.com:...`

---

## 二、日常开发流程

### 1. 本地改代码 + 预览

```powershell
cd D:\SEVENWORK\dsh\projects
pnpm dev            # 本地起服务，默认 3000 端口
```

浏览器打开 `http://localhost:3000` 逐项自测（工具页、解析、后台……）。

### 2. 提交并推送

```powershell
git add -A
git commit -m "改了什么"
git push
```

### 3. 同步到线上

**方式 A：宝塔终端一行命令（推荐）**

```bash
cd /www/wwwroot/tools && bash scripts/sync-to-server.sh
```

脚本会自动：拉代码 → 依赖有变才装 → 构建 → 重启 pm2 → 打一次接口自测。

**方式 B：宝塔「计划任务」常驻一条**（可选）

任务类型 Shell，周期「每天」，脚本：

```bash
cd /www/wwwroot/tools && bash scripts/sync-to-server.sh >> /www/wwwlogs/m7-sync.log 2>&1
```

想手动触发就点任务右侧「执行」。

---

## 三、常见情况

| 情况 | 做法 |
|---|---|
| 只改了页面/文案，没装新依赖 | 照常 push，sync 脚本会跳过 `pnpm install` |
| 加了新依赖（改 package.json） | 照常 push，脚本检测到会自动装 |
| 服务器上的文件被手动改过 | sync 脚本用 `reset --hard`，会丢弃服务器本地改动：**服务器上不要直接改代码** |
| 构建失败要回滚 | `git log` 找到上个提交，`git revert <hash> && git push`，再跑 sync |
| Cookie 过期 | 只改服务器 `.env.local`，不用进 git，改完 `pm2 restart toolbox-app` |
| 上线后发现问题 | 本地 `git revert` 后 push，服务器再跑 sync |

---

## 四、第一次上线前必查

- [ ] GitHub 仓库是 **Private**
- [ ] `git ls-files | grep -i env` 无输出（确认没把 `.env.local` 提交进去）
- [ ] 服务器 `tools/.env.local` 里 `DOUYIN_COOKIE` 在位
- [ ] `pm2 list` 里 `toolbox-app` 是 online
