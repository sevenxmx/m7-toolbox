const task = await taskSpace(1);
const page = task.page("p1");

await page.click("text=添加任务", { label: "添加任务" });
await page.waitForTimeout(3000);

const info = await page.evaluate(() => {
  const labels = [...document.querySelectorAll("label, .el-form-item__label")].map((l) => (l.innerText || "").trim()).filter(Boolean);
  const inputs = [...document.querySelectorAll("input, textarea")].map((i) => ({
    tag: i.tagName, type: i.type, ph: i.placeholder || "", cls: String(i.className).slice(0, 40), visible: i.offsetParent !== null,
  }));
  return { labels: labels.slice(0, 20), inputs: inputs.slice(0, 20), text: (document.body.innerText || "").split("\n").map((l) => l.trim()).filter(Boolean).slice(-40) };
});
console.log(JSON.stringify(info, null, 2));