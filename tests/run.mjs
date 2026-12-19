// End-to-end test: loads each example, checks validation, runs the lifecycle check,
// and opens a local folder through the service worker.
// Expects the ograf-templates repository next to this one (../ograf-templates).
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";

const T = { ".html": "text/html", ".mjs": "text/javascript", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const root = resolve("..");
const srv = createServer(async (q, r) => {
  const p = decodeURIComponent(new URL(q.url, "http://x").pathname);
  const f = join(root, p.endsWith("/") ? p + "index.html" : p);
  try { const b = await readFile(f); r.writeHead(200, { "content-type": T[extname(f)] || "application/octet-stream" }); r.end(b); }
  catch { r.writeHead(404).end(); }
});
await new Promise((r) => srv.listen(0, r));
const base = `http://localhost:${srv.address().port}`;
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let failed = 0;
for (const ex of ["lower-third", "ticker", "scorebug", "poll", "studio-clock"]) {
  await page.goto(`${base}/ograf-playground/?examples=${base}/ograf-templates/graphics/&example=${ex}`);
  await page.waitForSelector("#play:not([disabled])");
  const valid = await page.textContent("#validation .badge");
  await page.click("#check");
  await page.waitForFunction(() => /checks passed/.test(document.querySelector("#checkResults")?.lastElementChild?.textContent || ""), null, { timeout: 30000 });
  const summary = await page.locator("#checkResults li").last().textContent();
  const ok = /^Valid/.test(valid) && /^(\d+) of \1 checks passed/.test(summary);
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${ex}: ${valid} | ${summary}`);
}
// Local folder through the service worker
await page.goto(`${base}/ograf-playground/?examples=${base}/ograf-templates/graphics/`);
await page.waitForSelector("#play:not([disabled])");
await page.setInputFiles("#folder", resolve("../ograf-templates/graphics/poll"));
await page.waitForFunction(() => /Poll/.test(document.querySelector("#info")?.textContent || ""), null, { timeout: 15000 });
await page.waitForSelector("#play:not([disabled])");
await page.click("#play");
await page.waitForTimeout(2200);
const local = await page.evaluate(() => [...document.querySelectorAll("#log div")].slice(0, 3).map((d) => d.textContent).join(" | "));
const localOk = /playAction → \{"statusCode":200,"currentStep":0\}/.test(local);
if (!localOk) failed++;
console.log(`${localOk ? "ok  " : "FAIL"} local folder: ${local}`);
if (process.argv.includes("--screenshot")) await page.screenshot({ path: "docs/screenshot.png" });
if (errors.length) { failed++; console.error("Page errors:", errors); }
await browser.close();
srv.close();
process.exit(failed ? 1 : 0);
