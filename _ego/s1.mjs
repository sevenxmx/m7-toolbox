// 打开宝塔面板，检查登录态
const task = await taskSpace("m7 local sync setup");
const page = task.page("p1");

await page.goto("http://193.112.16.42:8888/tencentcloud", { timeout: 60000 });
await page.waitForLoadState("domcontentloaded", { timeout: 30000 }).catch(() => {});
await page.waitForTimeout(4000);

console.log(JSON.stringify({ taskSpaceId: task.spaceId, url: await page.url(), title: await page.title() }, null, 2));
const tail = await page.evaluate(() => (document.body.innerText || "").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 30).join("\n"));
console.log(tail);
