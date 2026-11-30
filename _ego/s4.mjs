const task = await taskSpace(1);
const page = task.page("p1");

await page.mouse.click(700, 400, { label: "聚焦终端" });
await page.waitForTimeout(500);

const cmd =
  'bash -lc \'Out=/www/wwwroot/tools/public/vt-status.txt; { echo "SSHD=$(systemctl is-active sshd 2>/dev/null)"; echo "PORT22=$(ss -tln 2>/dev/null | grep -c ":22 ")"; echo "FW=$(firewall-cmd --list-ports 2>/dev/null | tr "\\n" " ")"; echo "SELINUX=$(getenforce 2>/dev/null)"; echo "OS=$(grep ^PRETTY_NAME /etc/os-release)"; echo "NODE=$(node -v)"; echo "PNPM=$(pnpm -v 2>/dev/null)"; echo "PM2=$(pm2 -v 2>/dev/null)"; echo "SSHCFG=$(grep -E "^(Port|PermitRootLogin|PasswordAuthentication)" /etc/ssh/sshd_config 2>/dev/null | tr "\\n" ";")"; } > $Out 2>&1; echo WROTE\'';
await page.keyboard.type(cmd, { delay: 8 });
await page.keyboard.press("Enter");
await page.waitForTimeout(7000);
console.log("sent");