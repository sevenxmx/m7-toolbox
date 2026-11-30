// 用「写文件 + HTTP 取回」的方式读取服务器命令输出（终端是 canvas，读不到文本）
const task = await taskSpace(1);
const page = task.page("p1");

await page.mouse.click(700, 400, { label: "聚焦终端" });
await page.waitForTimeout(500);

const cmd =
  'bash -lc \'Out=/www/wwwroot/tools/public/_vt.txt; { echo "SSHD=$(systemctl is-active sshd 2>/dev/null)"; echo "PORT22=$(ss -tln 2>/dev/null | grep -c ":22 ")"; echo "FW=$(firewall-cmd --list-ports 2>/dev/null | tr "\\n" " ")"; echo "IPT=$(iptables -L INPUT -n 2>/dev/null | head -5 | tr "\\n" ";")"; echo "SELINUX=$(getenforce 2>/dev/null)"; echo "OS=$(cat /etc/os-release | grep ^PRETTY_NAME)"; echo "NODE=$(node -v)"; echo "PNPM=$(pnpm -v 2>/dev/null)"; echo "PM2=$(pm2 -v 2>/dev/null)"; } > $Out 2>&1\'';

await page.keyboard.type(cmd, { delay: 8 });
await page.keyboard.press("Enter");
await page.waitForTimeout(6000);
console.log("command sent");