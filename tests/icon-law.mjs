// Goldenseam 金縷玉甲 — icon law pins (canon conv-1771, design lint T33 / T35). 320x640, zh / en / ja / ko.
// Fails if broken:
//   (a) a default surface (bench, plates, duel, repair, result) shows a letter of any script: only signs and numbers
//   (b) a visible control has no words for a screen reader (the words moved, they did not vanish)
//   (c) a control is under 44px, or is cut off with nothing to scroll
//   (d) the duel: battlefield on top in under 70% of the screen, or more than one bar / 90px above it
//   (e) the details no longer explain: ⓘ on each view, a long press on a plate (which must not also sew it)
//   (f) the served Dawn Glyph Lib misses a sign the game uses, or a blocked lib blanks the game instead of showing words
// Usage: node tests/icon-law.mjs [--file other.html] [--url https://goldenseam.dawnstudio.app/] [--shots dir]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
let url = opt("--url"), server = null;
const shots = opt("--shots");
if (shots) fs.mkdirSync(shots, { recursive: true });
if (!url) {
  const file = path.resolve(opt("--file") || path.join(here, "..", "index.html"));
  server = http.createServer((req, res) => {
    if (new URL(req.url, "http://x").pathname !== "/") { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${server.address().port}/`;
}
const fails = [];
const check = (name, ok, detail = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${!ok && detail ? " — " + detail : ""}`); if (!ok) fails.push(name); };

const look = () => {
  const W = innerWidth, H = innerHeight;
  const shown = (el) => { for (let p = el; p && p.nodeType === 1; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === "none" || s.visibility === "hidden" || +s.opacity < 0.05 || p.classList.contains("sr")) return false; } const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
  const letters = (t) => (t || "").replace(/[^\p{L}]/gu, "");
  const out = { letters: [], mute: [], small: [], cut: [], glyphs: 0 };
  for (const el of document.querySelectorAll("body *")) {
    if (/^(SCRIPT|STYLE|OPTION)$/i.test(el.tagName) || !shown(el)) continue;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("") + ["::before", "::after"].map((p) => getComputedStyle(el, p).content).filter((c) => /^"/.test(c)).join("");
    if (letters(own)) out.letters.push(el.tagName + "." + (el.className.baseVal ?? el.className) + " " + own.trim().slice(0, 20));
    if (el.matches("svg[data-glyph]")) out.glyphs++;
    if (el.tagName !== "BUTTON") continue;
    const r = el.getBoundingClientRect(), id = el.id || el.className || el.dataset.move;
    if (!letters(el.getAttribute("aria-label") || el.textContent)) out.mute.push(id);
    if (Math.min(r.width, r.height) < 43.5) out.small.push(`${id} ${Math.round(r.width)}x${Math.round(r.height)}`);
    const v = el.closest(".view"), scrolls = v && /auto|scroll/.test(getComputedStyle(v).overflowY) && v.scrollHeight > v.clientHeight + 1;
    if (r.left < -1 || r.right > W + 1 || r.top < -1 || (r.bottom > H + 1 && !scrolls)) out.cut.push(`${id} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
  }
  return out;
};
const field = () => {
  const cv = document.getElementById("stage"), clear = (e) => { const s = getComputedStyle(e); return s.backgroundImage === "none" && /, 0\)$|transparent/.test(s.backgroundColor) && !e.closest("svg"); };
  const st = document.createElement("style"); st.textContent = "*{pointer-events:auto!important}"; document.head.appendChild(st);
  let on = 0; for (let i = 0; i < 16; i++) for (let j = 0; j < 32; j++) for (const e of document.elementsFromPoint((i + 0.5) * innerWidth / 16, (j + 0.5) * innerHeight / 32)) {
    if (e === cv) { on++; break; } if (+getComputedStyle(e).opacity < 0.05) continue; if (!clear(e)) break; }
  st.remove(); return { share: on / 512, bar: Math.round(cv.getBoundingClientRect().top) };
};

const browser = await chromium.launch();
async function open(lang, block) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
  await ctx.route(/cloudflareinsights|fonts\.(googleapis|gstatic)/, (r) => r.abort());
  if (block) await ctx.route(/dawn-glyph/, (r) => r.abort());
  await ctx.addInitScript((l) => { if (!localStorage.getItem("jlyj-lang")) localStorage.setItem("jlyj-lang", l); }, lang);
  const page = await ctx.newPage(); page.errors = [];
  page.on("pageerror", (e) => page.errors.push(String(e)));
  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => window.DawnGameSettingsMounted && document.querySelector("#slots .slot"));
  // past the first duel, so the bench tools are out (the first visit itself is first-visit.mjs)
  if (!block) await page.evaluate(() => { S.lastResult = { win: true, turns: 1, loot: { shard: 0, thread: 0, hide: 0 } }; renderBench(); __coachUpdate(); });
  await page.waitForTimeout(700);
  return page;
}
async function judge(page, tag, minGlyphs) {
  await page.waitForTimeout(400);
  // measure the settled screen: on a loaded host the view was still sliding in (share 0.68-0.73, at rest 0.707)
  await page.waitForFunction(() => document.querySelector("#slots .slot svg[data-glyph]") && document.getAnimations().every((a) => a.playState === "finished" || a.effect.getComputedTiming().iterations === Infinity), null, { timeout: 8000 }).catch(() => {});
  const p = await page.evaluate(look);
  check(`(a) ${tag}: signs and numbers only`, !p.letters.length, JSON.stringify([...new Set(p.letters)].slice(0, 8)));
  check(`(b) ${tag}: every control has its words`, !p.mute.length, JSON.stringify(p.mute));
  check(`(c) ${tag}: controls >= 44px and reachable`, !p.small.length && !p.cut.length, JSON.stringify([...p.small, ...p.cut].slice(0, 6)));
  check(`(a) ${tag}: drawn with shared glyphs`, p.glyphs >= minGlyphs, `${p.glyphs} < ${minGlyphs}`);
  if (shots) await page.screenshot({ path: path.join(shots, tag.replace(/\W+/g, "-") + ".png") });
}
const sheet = (page) => page.evaluate(() => { const d = document.getElementById("sheet"); return d.open ? d.innerText : ""; });

async function run(lang) {
  const page = await open(lang), info = async () => { await page.tap("#infoBtn"); const t = await sheet(page); await page.tap("#sheetClose"); return t; };
  await judge(page, `${lang} bench`, 30);
  const w = await page.evaluate(() => ({ plate: pname(plateById("p-metal-j")), one: pone(plateById("p-metal-j")), helm: sname(0), cycle: t("cycle"), slash: t("atkLight"), horn: partName(0), note: partNote(0), price: t("priceRule"), move: MOVES[0].name[S.lang] }));
  const bench = await info();
  check(`(e) ${lang}: bench details name plates, slots and the cycle`, [w.plate, w.one, w.helm, w.cycle].every((x) => bench.includes(x)), JSON.stringify(w));
  await page.evaluate(() => { S.slots[3] = null; renderBench(); });
  await judge(page, `${lang} bench with an empty slot`, 28);
  await page.evaluate(() => { S.slots = ["p-wood-j", "p-fire-j", null, null, null]; renderBench(); });
  await judge(page, `${lang} bench, too few plates`, 18);
  await page.tap('#segbar button[data-p="1"]');
  await judge(page, `${lang} plates`, 30);
  await page.evaluate(() => { S.slots = ["p-wood-j", "p-fire-c", "p-earth-j", "p-metal-c", "p-water-j"]; S.hp = {}; renderBench(); setDiff("hell"); __showPanel("slots"); });
  await page.tap("#toDuelBtn");
  await judge(page, `${lang} duel`, 20);
  const f = await page.evaluate(field);
  check(`(d) ${lang}: battlefield on top in >= 70%, one bar <= 90px`, f.share >= 0.7 && f.bar <= 90, JSON.stringify(f));
  const duel = await info();
  check(`(e) ${lang}: duel details name attacks, parts and moves`, [w.slash, w.horn, w.note, w.move].every((x) => duel.includes(x)));
  await page.evaluate(() => { S.beast.parts[1].hp = 0; S.beast.parts[1].broken = true; S.hp[0] = 0; S.hp[1] = 3; S.heavyCd = 1; S.guarding = true; renderDuel(); for (const g of ["bite", "crit", "victory"]) pop(g, 50, 50); });
  await judge(page, `${lang} duel, broken and guarding`, 20);
  await page.evaluate(() => { S.mats.hide = 0; S.beast.hp = 0; endDuel(true); S.mats.hide = 0; });
  await page.waitForSelector("#view-repair.active"); await page.waitForTimeout(1200);
  await page.evaluate(() => renderRepair()); await page.waitForTimeout(1200);
  await judge(page, `${lang} win and repairs`, 16);
  check(`(e) ${lang}: repair details give the price rule`, (await info()).includes(w.price));
  await page.evaluate(() => { S.hp = {}; S.lastResult = { win: false, turns: 3, loot: { shard: 2, thread: 0, hide: 0 } }; renderRepair(); });
  await judge(page, `${lang} loss, nothing to repair`, 8);
  check(`${lang}: no page errors`, !page.errors.length, page.errors.join(" | "));
  await page.context().close();
}
async function once() {
  const page = await open("zh");
  await page.tap('#segbar button[data-p="1"]');
  const box = await page.locator('#plates [data-plate="p-metal-j"]').boundingBox(), at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const cdp = await page.context().newCDPSession(page), before = await page.evaluate(() => S.slots.join());
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] }); await page.waitForTimeout(650);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await page.waitForTimeout(200);
  const held = await sheet(page);
  check("(e) a long press on a plate opens its details and does not sew it", held.includes("鎏金・斷金") && held.includes("鬼 オニ") && before === (await page.evaluate(() => S.slots.join())), held.slice(0, 60));
  await page.tap("#sheetClose"); await page.tap('#plates [data-plate="p-metal-j"]');
  check("(e) the next tap still sews", (await page.evaluate(() => S.slots.includes("p-metal-j"))));
  const miss = await page.evaluate(() => [...document.querySelectorAll("[data-g]")].map((e) => e.dataset.g).concat(Object.keys(GW), Object.keys(GX), Object.values(ELEM)).filter((g) => !window.DawnGlyph || !DawnGlyph.has(g)));
  check("(f) the served lib has every sign", !miss.length, miss.join());
  await page.context().close();
  const p2 = await open("zh", true);
  const words = await p2.evaluate(() => { switchView("duel"); return { atk: document.getElementById("atkLight").textContent, part: document.querySelector(".partchip .n").innerText, lib: !!window.DawnGlyph }; });
  check("(f) lib blocked: words stand in and the duel starts", !words.lib && /連斬/.test(words.atk) && /獨角/.test(words.part) && !p2.errors.length, JSON.stringify([words, p2.errors]));
  await p2.context().close();
}
try { const r = await Promise.allSettled([...["zh", "en", "ja", "ko"].map(run), once()]); r.forEach((x) => { if (x.status === "rejected") check("run completed", false, String(x.reason && x.reason.stack || x.reason)); }); }
finally { await browser.close(); if (server) server.close(); }
console.log(fails.length ? `\n${fails.length} FAILING` : "\nicon law holds");
process.exit(fails.length ? 1 : 0);
