// Goldenseam 金縷玉甲 — details sheet and battlefield pins (coverage burn 2026-12-28).
// The icon law (conv-1771) moved every word into the details and every beast part onto the canvas. icon-law.mjs pins that
// they exist; this suite pins that they are RIGHT:
//
//   (ba) details numbers = game numbers: armour breakdown, plates, tiers, attacks, moves (three tiers), parts, battle log
//   (bb) the open sheet follows a language change; ✕, the backdrop and Escape close it
//   (bc) long press: a short tap, a moving finger or a scroll opens nothing; right click opens and does not sew;
//        works on a sewn slot; one tap closes the sheet afterwards
//   (bd) battlefield: at phone, tablet, desktop and landscape sizes every part is inside the cockpit, hit at its own centre,
//        and the canvas keeps the cockpit's shape after a rotation
//   (be) leaving the duel while the beast is about to strike: one strike, no error, the view stays
//   (bf) KNOWN BUGS - print "BUG ", do not fail the run (--strict makes them fail), "XPASS" once fixed.
//
// Shared Dawn libs are blocked, so the suite runs offline.
// Usage: node tests/details-stage.mjs [--file other.html] [--url https://…] [--strict]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const strict = argv.includes("--strict");

let url = opt("--url"), server = null;
if (!url) {
  const file = path.resolve(opt("--file") || path.join(here, "..", "index.html"));
  server = http.createServer((req, res) => {
    if (new URL(req.url, "http://x").pathname !== "/") { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${server.address().port}/`;
}

const fails = [], bugs = [];
const check = (name, ok, detail = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`); if (!ok) fails.push(name); };
const knownBug = (name, ok, detail = "") => { console.log(`${ok ? "XPASS" : "BUG "} ${name}${detail ? " — " + detail : ""}`); if (!ok) bugs.push(name); };

const browser = await chromium.launch();
const errors = [];
async function open(options) {
  const ctx = await browser.newContext(options);
  await ctx.route(/cloudflareinsights|fonts\.(googleapis|gstatic)|dawnstudio\.app\/lib\//, (r) => r.abort());
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(200);
  await page.evaluate(() => { Math.random = () => 0.99; });
  return page;
}
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const isOpen = (page) => page.evaluate(() => document.getElementById("sheet").open);

try {
  const page = await open(PHONE);
  // rows of the sheet as [name, text]; the name is the <b>, so a lookup cannot match a word in a sentence.
  const rows = (k) => page.evaluate((key) => { __sheet(key); const r = [...document.querySelectorAll("#sheetBody dd")].map((d) => [d.querySelector("b").textContent, d.textContent.slice(d.querySelector("b").textContent.length)]);
    const text = document.getElementById("sheetBody").textContent, title = document.getElementById("sheetTitle").textContent; document.getElementById("sheet").close(); return { rows: r, text, title }; }, k);

  // ---------- (ba) details = game
  const bench = await rows("bench");
  const want = await page.evaluate(() => ({ plates: PLATES.map((p) => [pname(p), `${t("def")} ${p.def} · ${t("dur")} ${p.def * 2}`]), tiers: Object.keys(DIFFS).map((k) => { DIFF = k; const b = newBeast(); return [diffName(k), `HP ${b.hp} · ATK ${b.atk}`]; }) }));
  await page.evaluate(() => { DIFF = "normal"; });
  const has = (s, [n, v]) => s.rows.some((r) => r[0] === n && r[1].includes(v));
  check("(ba) bench details: all 10 plates print the def and durability the game uses", want.plates.length === 10 && want.plates.every((w) => has(bench, w)), JSON.stringify(want.plates.filter((w) => !has(bench, w))));
  check("(ba) bench details: each tier prints the beast it really creates", want.tiers.every((w) => has(bench, w)), JSON.stringify(want.tiers));

  // Mixed build with a penalty: wood>earth −6, earth=earth +3, earth>metal +10, metal>water +10 on 18+21+13+12+18.
  const mixed = await page.evaluate(() => { S.slots = ["p-wood-j", "p-earth-j", "p-earth-c", "p-metal-c", "p-water-j"]; S.hp = {}; renderBench();
    return { total: computeArmour().total, w: [t("total") + " 99", `${t("base")} 82`, `${t("gen")} ×2 +20`, `${t("ctl")} ×1 −6`, `${t("same")} ×1 +3`, `${t("reso")} +3`] }; });
  const mixedText = (await rows("bench")).text;
  check("(ba) bench details: the armour breakdown adds up to the total (82 +20 −6 +3 = 99)", mixed.total === 99 && mixed.w.every((x) => mixedText.includes(x)), JSON.stringify(mixed.w.filter((x) => !mixedText.includes(x))));

  for (const tier of ["normal", "hard", "hell"]) {
    const names = await page.evaluate((k) => { setDiff(k); S.beast = null; switchView("duel");
      return MOVES.map((m) => { const keep = MOVES.slice(); MOVES.length = 0; MOVES.push(m); planIntent(); MOVES.length = 0; MOVES.push(...keep); return [m.name[S.lang], `${t("dmgWord")} ${S.beast.intentDmg}`]; }); }, tier);
    const d = await rows("duel");
    check(`(ba) duel details, ${tier}: every move prints the damage the beast plans`, names.every(([n, v]) => d.rows.some((r) => r[0] === n && r[1] === v)), JSON.stringify(names));
  }

  const blows = [];
  for (const spine of [false, true]) for (const kind of ["light", "heavy"]) {
    const b = await page.evaluate(([broken, k]) => { setDiff("normal"); startDuel(); if (broken) { S.beast.parts[1].hp = 0; S.beast.parts[1].broken = true; }
      const name = t(k === "heavy" ? "atkHeavy" : "atkLight"), id = k === "heavy" ? "atkHeavySub" : "atkLightSub"; renderDuel();
      __sheet("duel"); const row = [...document.querySelectorAll("#sheetBody dd")].find((d) => d.querySelector("b").textContent === name).textContent; document.getElementById("sheet").close();
      const button = parseInt(document.getElementById(id).textContent, 10), hp = S.beast.hp; playerAttack(k); const dealt = hp - S.beast.hp; S.duelOver = true; return { broken, k, dealt, button, row }; }, [spine, kind]);
    blows.push({ ...b, ok: b.dealt > 0 && b.button === b.dealt && (b.row.match(/\d+/g) || []).includes(String(b.dealt)) });
  }
  check("(ba) printed = dealt: button, details and blow agree (light / heavy, spine whole / broken)", blows.every((b) => b.ok), JSON.stringify(blows));

  await page.waitForTimeout(800); // the queued beast turns see duelOver and do nothing
  const parts = await page.evaluate(() => { startDuel(); S.beast.parts[0].hp = 0; S.beast.parts[0].broken = true; S.beast.parts[2].hp = 7; logLine(t("logGuard"), "jp"); return [[partName(0), t("brokenShort")], [partName(1), "64/64"], [partName(2), "7/50"], t("logGuard")]; });
  const duel = await rows("duel");
  check("(ba) duel details: part condition and the battle log are live", parts.slice(0, 3).every((w) => has(duel, w)) && duel.text.includes(parts[3]), JSON.stringify(parts));

  // ---------- (bb) language and closing
  const relabel = await page.evaluate(() => { __sheet("bench"); const out = {}; for (const l of ["en", "ja", "ko", "zh"]) { setLang(l); out[l] = document.getElementById("sheetTitle").textContent === T[l].benchH && document.getElementById("sheetBody").textContent.includes(PLATES[0].name[l]); } return out; });
  check("(bb) the open sheet follows a language change", Object.values(relabel).every(Boolean), JSON.stringify(relabel));
  const closes = {};
  await page.tap("#sheetClose"); closes.button = !(await isOpen(page));
  await page.evaluate(() => { __sheet("bench"); document.getElementById("sheetBody").querySelector("p").click(); }); closes.insideKeepsOpen = await isOpen(page);
  await page.evaluate(() => { const d = document.getElementById("sheet"); d.dispatchEvent(new MouseEvent("click", { bubbles: true })); }); closes.backdrop = !(await isOpen(page));
  await page.evaluate(() => __sheet("bench")); await page.keyboard.press("Escape"); closes.escape = !(await isOpen(page));
  check("(bb) ✕, the backdrop and Escape close the sheet; a tap on its text does not", Object.values(closes).every(Boolean), JSON.stringify(closes));

  // ---------- (bc) long press
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
  const ready = async () => { await page.evaluate(() => { S.slots = ["p-wood-j", "p-fire-c", "p-earth-j", "p-metal-c", "p-water-j"]; S.hp = {}; S.selected = 0; switchView("bench"); const d = document.getElementById("sheet"); if (d.open) d.close(); __showPanel("plates"); });
    const b = await page.locator('#plates [data-plate="p-metal-j"]').boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const slots = () => page.evaluate(() => S.slots.join());

  let at = await ready();
  await touch("touchStart", [at]); await page.waitForTimeout(150); await touch("touchEnd", []); await page.waitForTimeout(500);
  check("(bc) a short tap sews and opens no details", !(await isOpen(page)) && (await slots()).startsWith("p-metal-j"));

  at = await ready();
  const before = await slots();
  await touch("touchStart", [at]); await page.waitForTimeout(80);
  for (let i = 1; i <= 5; i++) await touch("touchMove", [{ x: at.x, y: at.y - i * 8 }]);
  await page.waitForTimeout(600); const movedOpen = await isOpen(page); await touch("touchEnd", []);
  check("(bc) a finger that moves (a scroll) neither opens details nor sews", !movedOpen && (await slots()) === before);

  await page.evaluate(() => __showPanel("slots"));
  await page.waitForTimeout(700); // slot pop-in
  const sb = await page.locator("#slots .slotmain").nth(2).boundingBox(), sp = { x: sb.x + sb.width / 2, y: sb.y + sb.height / 2 };
  await touch("touchStart", [sp]); await page.waitForTimeout(650); await touch("touchEnd", []); await page.waitForTimeout(150);
  check("(bc) a long press on a sewn slot explains the plate in it", (await isOpen(page)) && (await page.evaluate(() => document.getElementById("sheetTitle").textContent === pname(plateById("p-earth-j")))));
  await page.tap("#sheetClose");
  check("(bc) after a long press one tap closes the sheet", !(await isOpen(page)));

  // A press that ends without a click (the finger slides before lifting, or the system cancels the touch).
  const stuck = {};
  for (const end of ["slide", "cancel"]) {
    at = await ready();
    await touch("touchStart", [at]); await page.waitForTimeout(600);
    const opened = await isOpen(page);
    if (end === "slide") { for (let i = 1; i <= 5; i++) await touch("touchMove", [{ x: at.x, y: at.y - i * 10 }]); await touch("touchEnd", []); } else await touch("touchCancel", []);
    await page.waitForTimeout(200);
    await page.tap("#sheetClose"); const first = !(await isOpen(page));
    if (!first) await page.tap("#sheetClose");
    stuck[end] = { opened, first, second: !(await isOpen(page)) };
  }
  check("(bf pre) both presses open the details, and the sheet can be closed", Object.values(stuck).every((s) => s.opened && s.second), JSON.stringify(stuck));
  knownBug("(x1) after a long press that slides or is cancelled, the first tap on ✕ closes the sheet", Object.values(stuck).every((s) => s.first), JSON.stringify(stuck));
  await page.context().close();

  const desk = await open({ viewport: { width: 1280, height: 800 } });
  const was = await desk.evaluate(() => S.slots.join());
  await desk.click('#plates [data-plate="p-metal-j"]', { button: "right" });
  const right = { open: await isOpen(desk), same: was === (await desk.evaluate(() => S.slots.join())) };
  await desk.click("#sheetClose"); right.closed = !(await isOpen(desk));
  await desk.click('#plates [data-plate="p-metal-j"]'); right.sews = await desk.evaluate(() => S.slots[0] === "p-metal-j");
  check("(bc) right click explains without sewing, and the next left click sews", Object.values(right).every(Boolean), JSON.stringify(right));
  await desk.context().close();

  // ---------- (bd) battlefield geometry
  const aim = await open(PHONE);
  await aim.evaluate(() => { switchView("duel"); });
  const geo = async () => aim.evaluate(() => { const ck = document.getElementById("cockpit").getBoundingClientRect(), cv = document.getElementById("stage"), k = Math.min(2, devicePixelRatio || 1), out = [];
    document.querySelectorAll(".partchip").forEach((b, i) => { const p = partPoint(i), x = ck.left + p.x / 100 * ck.width, y = ck.top + p.y / 100 * ck.height, hit = document.elementFromPoint(x, y)?.closest("button");
      if (x < ck.left || x > ck.right || y < ck.top || y > ck.bottom) out.push(`part ${i} outside`); else if (hit !== b) out.push(`part ${i} covered by ${hit ? hit.id || "part " + hit.dataset.part : "nothing tappable"}`); });
    const c = document.getElementById("cockpit"); if (Math.abs(cv.width - c.clientWidth * k) > 1 || Math.abs(cv.height - c.clientHeight * k) > 1) out.push(`canvas ${cv.width}x${cv.height} in ${c.clientWidth}x${c.clientHeight}`); return out; });
  const sizes = [[320, 568], [320, 640], [390, 844], [768, 1024], [1280, 800], [844, 390]], geos = {};
  for (const [width, height] of sizes) { await aim.setViewportSize({ width, height }); await aim.waitForTimeout(700); geos[`${width}x${height}`] = await geo(); }
  for (const [size, bad] of Object.entries(geos)) check(`(bd) ${size}: beast parts on the field, each hit at its own centre, canvas fitted`, !bad.length, bad.join("; "));
  await aim.setViewportSize({ width: 390, height: 844 }); await aim.waitForTimeout(700);
  const aimed = [];
  for (const i of [0, 2, 1]) { await aim.tap(`.partchip[data-part="${i}"]`); aimed.push(await aim.evaluate(() => S.targetPart)); }
  check("(bd) tapping a part on the beast aims at it", aimed.join() === "0,2,1", aimed.join());

  // ---------- (be) leaving during the beast's delay
  const left = await aim.evaluate(async () => { startDuel(); const hp = youTotalHp().cur, dmg = S.beast.intentDmg; playerAttack("light"); switchView("bench"); await new Promise((r) => setTimeout(r, 1100)); return { lost: hp - youTotalHp().cur, dmg, view: document.querySelector(".view.active").id, over: S.duelOver }; });
  check("(be) leaving the duel mid-strike: one strike lands, the player stays on the bench, the duel is still on", left.lost === left.dmg && left.view === "view-bench" && !left.over, JSON.stringify(left));
  await aim.context().close();

  check("no page errors", errors.length === 0, JSON.stringify(errors.slice(0, 3)));
} catch (e) {
  check("suite ran without throwing", false, String(e && e.stack || e));
} finally {
  await browser.close();
  if (server) server.close();
}

if (bugs.length) console.log(`\nknown bugs still open: ${bugs.length}`);
if (fails.length || (strict && bugs.length)) { console.log(`\ndetails-stage FAIL (${fails.length} fail${strict ? `, ${bugs.length} known bug` : ""})`); process.exit(1); }
console.log(`\ndetails-stage ok${bugs.length ? ` (known bugs still open: ${bugs.length})` : ""}`);
