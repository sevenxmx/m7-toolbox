const task = await taskSpace(1);
const page = task.page("p1");

const info = await page.evaluate(() => {
  const xt = document.querySelector(".xterm");
  const rect = xt ? xt.getBoundingClientRect() : null;
  const btns = [...document.querySelectorAll("button, .el-button")].map((b) => ({
    text: (b.innerText || "").trim().slice(0, 20),
    cls: String(b.className).slice(0, 50),
    visible: b.offsetParent !== null,
  })).filter((b) => b.visible && b.text);
  return {
    rect: rect ? { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) } : null,
    buttons: btns.slice(0, 15),
    fullText: (document.body.innerText || "").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 45),
  };
});
console.log(JSON.stringify(info, null, 2));