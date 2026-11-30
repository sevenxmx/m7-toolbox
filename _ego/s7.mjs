const task = await taskSpace(1);
const page = task.page("p1");

await page.click("loc=href:/crontab", { label: "打开计划任务" });
await page.waitForTimeout(5000);

const info = await page.evaluate(() => ({
  url: location.href,
  buttons: [...document.querySelectorAll("button, .el-button")].map((b) => (b.innerText || "").trim()).filter(Boolean).slice(0, 12),
  text: (document.body.innerText || "").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 40),
}));
console.log(JSON.stringify(info, null, 2));