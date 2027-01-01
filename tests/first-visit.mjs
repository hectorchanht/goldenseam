// Goldenseam — before the first duel the bench is one layer, and colours keep one meaning (Supercell quality gate S2/S4/S5/S7).
//   node tests/first-visit.mjs [--file other.html | --url https://goldenseam.dawnstudio.app/]
// Fails if broken:
//   (a) a new player's armour is not ready to fight, or the bench shows stock, re-threading or the chain before the first duel;
//   (b) the duel button is not the biggest button, is not the one that glows, or the first blow is more than three taps away;
//   (c) the bench tools stay hidden after the first duel, or a returning player loses them;
//   (d) two of the five elements, the danger red and the main-button gold come within reach of each other.
import path from "node:path";
import { chromium } from "playwright";

const opt = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const file = path.resolve(opt("--file") || new URL("../index.html", import.meta.url).pathname), url = opt("--url") || "http://goldenseam.test/";
let bad = 0;
const check = (name, ok, got) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " — " + JSON.stringify(got)}`); if (!ok) bad++; };
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route(/cloudflareinsights|posthog|fonts\./, (r) => r.abort());
  await ctx.route("http://goldenseam.test/**", (r) => new URL(r.request().url()).pathname === "/" ? r.fulfill({ path: file, contentType: "text/html" }) : r.fulfill({ status: 404 }));
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const TOOLS = ["#segbar", ".swap", "#chainviz"];
  const look = () => page.evaluate((tools) => {
    const size = (e) => { const r = e.getBoundingClientRect(); return r.width * r.height; }, all = [...document.querySelectorAll("#view-bench button")].filter((b) => size(b));
    return { tools: tools.filter((q) => size(document.querySelector(q))), filled: S.slots.filter(Boolean).length, total: computeArmour().total, biggest: all.filter((b) => b.matches(".btn")).sort((x, y) => size(y) - size(x))[0].id, glow: [...document.querySelectorAll("#view-bench .coach-glow")].filter(size).map((e) => e.id) };
  }, TOOLS);
  await page.goto(url); await page.waitForFunction(() => window.DawnGlyph && document.querySelector("#toDuelBtn svg"));
  let v = await look();
  check("(a) first visit: five plates sewn, a linked chain", v.filled === 5 && v.total >= 100, v);
  check("(a) first visit: no stock, no re-threading, no chain", !v.tools.length, v.tools);
  check("(b) the duel button is the biggest and the only one that glows", v.biggest === "toDuelBtn" && v.glow.join() === "toDuelBtn", v);
  await page.tap("#toDuelBtn"); await page.waitForSelector("#view-duel.active");
  const hp = await page.evaluate(() => S.beast.hp);
  await page.tap("#atkLight"); await page.waitForTimeout(300);
  check("(b) two taps to the first blow", await page.evaluate((h) => S.beast.hp < h, hp));
  await page.evaluate(() => { endDuel(true); switchView("bench"); }); v = await look();
  check("(c) after the first duel the bench tools are there", v.tools.length === 3, v.tools);
  check("(c) and the bench lessons start: the stock glows, not the duel button", v.glow.length > 0 && !v.glow.includes("toDuelBtn"), v.glow);
  await page.reload(); await page.waitForFunction(() => window.DawnGlyph && document.querySelector("#toDuelBtn svg")); v = await look();
  check("(c) a returning player keeps them", v.tools.length === 3, v.tools);

  // (d) CIE76 distance; 2.3 is just noticeable, the old pairs measured 0 (fire = danger, metal = gold) or near it
  const near = await page.evaluate(() => {
    const px = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const lab = (css) => { px.fillStyle = css; px.fillRect(0, 0, 1, 1); const [r, g, b] = [...px.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => (v /= 255) > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92);
      const f = (t) => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116, x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
    const root = getComputedStyle(document.documentElement), c = { danger: root.getPropertyValue("--danger"), gold: root.getPropertyValue("--gold") };
    for (const e of ["wood", "fire", "earth", "metal", "water"]) { const s = document.createElement("i"); s.className = "el-" + e; document.body.append(s); c[e] = getComputedStyle(s).color; s.remove(); }
    const k = Object.keys(c), out = [];
    for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) { const a = lab(c[k[i]]), b = lab(c[k[j]]); out.push([Math.round(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])), k[i], k[j]]); }
    return out.sort((a, b) => a[0] - b[0]);
  });
  check("(d) every two of danger, main gold and the five elements are 25 or more apart", near[0][0] >= 25, near.slice(0, 4));
  console.log("      closest: " + near[0].join(" "));
  check("no page errors", !errors.length, errors);
} finally { await browser.close(); }
console.log(bad ? `${bad} FAILED` : "first-visit ok"); process.exit(bad ? 1 : 0);
