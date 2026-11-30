const task = await taskSpace(1);
const page = task.page("p1");

console.log("url:", await page.url());
const focus = await page.evaluate(() => ({
  active: document.activeElement ? document.activeElement.tagName + "." + String(document.activeElement.className).slice(0, 40) : "none",
  textarea: Boolean(document.querySelector(".xterm-helper-textarea")),
  xterms: document.querySelectorAll(".xterm").length,
}));
console.log("focus:", JSON.stringify(focus));

// 点击终端区域再输入
await page.mouse.click(600, 350, { label: "聚焦终端" });
await page.waitForTimeout(600);
await page.keyboard.type('echo TEST123 > /www/wwwroot/tools/public/vt-status.txt', { delay: 20 });
await page.keyboard.press("Enter");
await page.waitForTimeout(4000);
console.log("typed simple echo");