// Fresh-profile hydration check: load /, capture every console message.
import { chromium } from "playwright";

const browser = await chromium.launch();
const ctx = await browser.newContext(); // fresh profile, empty cache
const page = await ctx.newPage();
const msgs = [];
page.on("console", (m) => {
  if (["error", "warning"].includes(m.type())) msgs.push(`[${m.type()}] ${m.text().slice(0, 220)}`);
});
page.on("pageerror", (e) => msgs.push(`[PAGEERROR] ${e.message.slice(0, 220)}`));

await page.goto("http://localhost:3000/", { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
await page.waitForTimeout(6000);
console.log("---- fresh-load console (errors/warnings only) ----");
console.log(msgs.length ? msgs.join("\n") : "(clean — no hydration errors)");

// also check the FAQ accordion actually works after hydration
const faqButtons = await page.locator('[data-slot="accordion-trigger"]').count();
console.log("accordion items rendered:", faqButtons);
await page.locator('[data-slot="accordion-trigger"]').first().click();
await page.waitForTimeout(600);
const expanded = await page.locator('[data-slot="accordion-trigger"][data-state="open"], button[aria-expanded="true"][data-slot="accordion-trigger"]').count();
console.log("accordion opens on click:", expanded > 0 ? "YES" : "NO");
await browser.close();
