// Prove/disprove: does a WebGL-unavailable browser blank the landing page?
import { chromium } from "playwright";

const browser = await chromium.launch({ args: ["--disable-gpu", "--disable-webgl", "--disable-webgl2", "--use-gl=swiftshader-webgl"] });
const ctx = await browser.newContext();
// Belt & braces: make canvas.getContext return null for any webgl flavor
await ctx.addInitScript(() => {
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    if (typeof type === "string" && type.includes("webgl")) return null;
    return orig.call(this, type, ...rest);
  };
});
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push("CONSOLE: " + m.text()); });

await page.goto("http://localhost:3000/", { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
await page.waitForTimeout(6000);

const bodyText = await page.evaluate(() => document.body.innerText.slice(0, 200).replace(/\n/g, " | "));
const bodyChildren = await page.evaluate(() => document.body.children.length);
await page.screenshot({ path: "/tmp/render/webgl_fail_test.png" });

console.log("BODY CHILDREN:", bodyChildren);
console.log("BODY TEXT:", JSON.stringify(bodyText));
console.log("ERRORS:", errors.length ? errors.join("\n") : "(none)");
await browser.close();
