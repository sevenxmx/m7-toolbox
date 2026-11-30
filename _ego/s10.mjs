const task = await taskSpace(1);
const page = task.page("p1");

const script = `#!/bin/bash
OUT=/www/wwwroot/tools/public/vt-status.txt
{
  echo "TIME=$(date '+%F %T')"
  echo "SSHD_ACTIVE=$(systemctl is-active sshd 2>/dev/null)"
  echo "SSHD_ENABLED=$(systemctl is-enabled sshd 2>/dev/null)"
  echo "PORT22_LISTEN=$(ss -tln 2>/dev/null | grep -c ':22 ')"
  echo "FIREWALLD=$(systemctl is-active firewalld 2>/dev/null)"
  echo "FW_PORTS=$(firewall-cmd --list-ports 2>/dev/null | tr '\\n' ' ')"
  echo "FW_SERVICES=$(firewall-cmd --list-services 2>/dev/null | tr '\\n' ' ')"
  echo "IPTABLES_INPUT=$(iptables -L INPUT -n 2>/dev/null | head -3 | tr '\\n' ';')"
  echo "OS=$(grep ^PRETTY_NAME /etc/os-release 2>/dev/null)"
  echo "NODE=$(node -v 2>/dev/null)"
  echo "PNPM=$(pnpm -v 2>/dev/null)"
  echo "PM2=$(pm2 -v 2>/dev/null)"
  echo "SSH_PORT_CFG=$(grep -iE '^Port|^PermitRootLogin|^PasswordAuthentication' /etc/ssh/sshd_config 2>/dev/null | tr '\\n' ';')"
} > "$OUT" 2>&1
chmod 644 "$OUT"
`;

await page.fill('input[placeholder="请输入计划任务名称"]', 'm7-diag');
await page.fill('textarea[placeholder="请输入脚本内容"]', script);
await page.waitForTimeout(800);

try {
  await page.click('loc=role:button[name="确定"]', { label: "保存任务" });
  console.log("clicked 确定");
} catch (e) {
  console.log("确定 failed:", String(e).slice(0, 150));
}
await page.waitForTimeout(4000);

const info = await page.evaluate(() => ({
  rows: [...document.querySelectorAll("tbody tr")].map((r) => (r.innerText || "").replace(/\s+/g, " ").trim()).slice(0, 5),
  tail: (document.body.innerText || "").split("\n").map((l) => l.trim()).filter(Boolean).slice(-12).join("\n"),
}));
console.log(JSON.stringify(info, null, 2));