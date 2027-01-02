// Helper, not a test: the setup every browser suite needs. Options, page server, check / knownBug, exit code.
//   --file other.html   test another copy of the page        --url https://…   test a deployed page
//   --strict            known bugs fail the run too
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const argv = process.argv.slice(2);
export const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
export const strict = argv.includes("--strict");
export const pageFile = path.resolve(opt("--file") || fileURLToPath(new URL("../../index.html", import.meta.url)));
export const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

const fails = [], bugs = [];
export const errors = []; // page errors of every watched page
export const check = (name, ok, detail = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`); if (!ok) fails.push(name); };
/** Assert the CORRECT behaviour of a reported bug: prints "BUG " while it is open, "XPASS" once fixed. */
export const knownBug = (name, ok, detail = "") => { console.log(`${ok ? "XPASS" : "BUG "} ${name}${detail ? " — " + detail : ""}`); if (!ok) bugs.push(name); };
export const watch = (page) => { page.on("pageerror", (e) => errors.push(String(e))); return page; };

async function serve() {
  const server = http.createServer((req, res) => {
    if (new URL(req.url, "http://x").pathname !== "/") { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); fs.createReadStream(pageFile).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

/** Run one suite: body({ browser, url }). Prints the summary and sets the exit code. */
export async function suite(name, body) {
  const server = opt("--url") ? { url: opt("--url"), close() {} } : await serve();
  const browser = await chromium.launch();
  try {
    await body({ browser, url: server.url });
    check("no page errors", errors.length === 0, JSON.stringify(errors.slice(0, 3)));
  } catch (e) {
    check("suite ran without throwing", false, String(e && e.stack || e));
  } finally {
    await browser.close();
    server.close();
  }
  if (bugs.length) console.log(`\nknown bugs still open: ${bugs.length}`);
  const bad = fails.length || (strict && bugs.length);
  console.log(bad ? `\n${name} FAIL (${fails.length} fail${strict ? `, ${bugs.length} known bug` : ""})` : `\n${name} ok${bugs.length ? ` (known bugs still open: ${bugs.length})` : ""}`);
  process.exitCode = bad ? 1 : 0;
}
