// Uses the page as a person would. `playwright`, or `playwright-core` with CHROMIUM_PATH.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const path = process.env.CHROMIUM_PATH;
const pw = path ? createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url)("playwright-core") : await import("playwright");
const site = new URL("../site/", import.meta.url);
const types = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml" };
const server = createServer(async (req, res) => {
  const name = req.url === "/" ? "index.html" : req.url.slice(1);
  try {
    const body = await readFile(new URL(name, site));
    res.writeHead(200, { "content-type": types[name.split(".").pop()] }).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const url = `http://127.0.0.1:${server.address().port}/`;

for (const name of path ? ["chromium"] : ["chromium", "firefox", "webkit"]) {
  const browser = await pw[name].launch(path ? { executablePath: path } : {});
  const page = await browser.newPage({ viewport: { width: 400, height: 800 }, locale: "en-GB" });
  const problems = [];
  page.on("pageerror", (e) => problems.push(String(e)));
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  await page.goto(url);
  const verdict = () => page.textContent("#verdict");

  assert.equal(await page.evaluate(() => [...document.querySelectorAll("[data-t]")].every((n) => n.textContent && !n.textContent.includes("=>"))), true);
  await page.click("#go");
  assert.match(await page.textContent("#error"), /at least two/);
  await page.fill("#work", "1 2 3 4\n2 5 7 9\n\n1 2 3 4\n0 1 2 1\n\n1 0 -1 2\n0 1 2 1");
  await page.click("#go");
  assert.equal(await verdict(), "The first wrong step is step 1");
  assert.deepEqual(await page.locator("td.wrong").allTextContents(), ["2"]);
  assert.match(await page.textContent(".move.bad"), /R2 → R2 − 2R1.*column 3 should be 1/);
  assert.equal(await page.evaluate(() => document.activeElement.id), "verdict");

  await page.click("#lang");
  assert.equal(await verdict(), "El primer paso mal es el 1");
  assert.match(await page.textContent(".move.bad"), /F2 → F2 − 2F1/);
  await page.fill("#work", "1 2\n3 y\n\n1 2\n3 4");
  await page.keyboard.press("Control+Enter");
  assert.match(await page.textContent("#error"), /Línea 2: «y»/);
  assert.equal(await page.isVisible("#result"), false);

  await page.click("#example");
  assert.equal(await verdict(), "El primer paso mal es el 2");
  if (process.env.SHOT) {
    await page.screenshot({ path: process.env.SHOT, fullPage: true });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.screenshot({ path: process.env.SHOT.replace(".png", "-dark.png"), fullPage: true });
  }
  await page.setViewportSize({ width: 360, height: 700 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways scrolling");
  assert.deepEqual(problems, []);
  await browser.close();
  console.log(`${name}: ok`);
}
server.close();
