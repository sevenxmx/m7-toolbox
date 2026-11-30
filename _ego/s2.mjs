// 打开终端，检查 SSH 服务状态与防火墙
const task = await taskSpace(1);
const page = task.page("p1");

await page.click("loc=href:/xterm", { label: "打开终端" });
await page.waitForTimeout(6000);
try {
  await page.click("text=本地服务器", { label: "打开本地终端" });
  await page.waitForTimeout(4000);
} catch (e) {
  console.log("本地服务器:", String(e).slice(0, 120));
}

await page.mouse.click(700, 400, { label: "聚焦终端" });
await page.waitForTimeout(600);

const cmd = 'systemctl is-active sshd 2>/dev/null; ss -tlnp | grep -E ":22\\b" ; echo ---FW---; firewall-cmd --list-ports 2>/dev/null; echo ---SELINUX---; getenforce 2>/dev/null; echo ---DONE---';
await page.keyboard.type(cmd, { delay: 10 });
await page.keyboard.press("Enter");
await page.waitForTimeout(8000);

const shot = await page.screenshot({ path: "D:/SEVENWORK/dsh/projects/_ego/s2.png" });
console.log("screenshot:", shot);
