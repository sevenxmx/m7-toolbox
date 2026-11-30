# 部署常见问题解答

## 为什么构建看起来卡住了？

### 原因

Next.js 项目首次构建需要：
1. 编译所有 TypeScript 文件
2. 优化和打包所有组件
3. 生成静态页面和 API 路由

在性能较低的服务器上（如 1 核 2G），这个过程可能需要 **3-10 分钟**。

### 如何判断构建是否正常进行？

**方法 1：查看构建日志**
```bash
tail -f /tmp/build.log
```

**方法 2：查看 CPU 使用率**
```bash
top
```
如果 `node` 进程 CPU 使用率较高，说明构建正在进行。

**方法 3：查看内存使用**
```bash
free -h
```
构建过程会占用较多内存，这是正常的。

### 构建超时怎么办？

如果构建超过 10 分钟仍未完成：

1. **检查服务器配置**
   ```bash
   # 查看 CPU 和内存
   cat /proc/cpuinfo | grep processor | wc -l
   free -h
   ```

2. **增加服务器内存**
   - 最低要求：2GB RAM
   - 推荐配置：4GB RAM

3. **手动构建并查看详细日志**
   ```bash
   cd /www/wwwroot/M7-tools
   pnpm build
   ```

4. **检查是否有错误**
   ```bash
   tail -n 50 /tmp/build.log
   ```

### 优化建议

1. **升级服务器配置**
   - CPU：2 核以上
   - 内存：4GB 以上
   - 磁盘：SSD

2. **使用 Swap 分区（临时方案）**
   ```bash
   # 创建 2GB Swap
   sudo fallocate -l 2G /swapfile
   sudo chmod 600 /swapfile
   sudo mkswap /swapfile
   sudo swapon /swapfile
   
   # 永久生效
   echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
   ```

3. **减少构建压力**
   ```bash
   # 限制并行构建数量
   export NEXT_TELEMETRY_DISABLED=1
   pnpm build
   ```

## 其他常见问题

### Q: 构建失败怎么办？
A: 查看错误日志：
```bash
tail -n 50 /tmp/build.log
```

### Q: 服务启动失败？
A: 检查 PM2 日志：
```bash
pm2 logs toolbox-app --lines 50
```

### Q: 如何查看服务状态？
A: 
```bash
pm2 status
pm2 show toolbox-app
```

### Q: 如何重启服务？
A:
```bash
pm2 restart toolbox-app
```

### Q: 如何查看实时日志？
A:
```bash
pm2 logs toolbox-app
```
