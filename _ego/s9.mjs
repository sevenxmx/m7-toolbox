const task = await taskSpace(1);
const page = task.page("p1");

const cm = await page.evaluate(() => ({
  hasCodeMirror: document.querySelectorAll(".CodeMirror").length,
  hasAce: document.querySelectorAll(".ace_editor").length,
  textareas: [...document.querySelectorAll("textarea")].map((t) => ({ cls: String(t.className).slice(0, 50), visible: t.offsetParent !== null, ph: t.placeholder || "" })),
  pres: document.querySelectorAll("pre").length,
}));
console.log(JSON.stringify(cm, null, 2));