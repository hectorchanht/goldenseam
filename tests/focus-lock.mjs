// Goldenseam 金縷玉甲 — GAME FOCUS LOCK + difficulty doctrine pins (2026-12-07).
// Fails if broken (390x844 phone):
//   (i)   the lock toggle sits in the cockpit's top corner, >=44px hit area, icon >=22px, not covered,
//         not over the HUD pills / intent banner, and its icon swaps on every tap
//   (ii)  while locked the duel surface (cockpit + action buttons) does not scroll or shift: log lines,
//         the coach finishing mid-round (the pre-fix bug: the bar vanished and the duel jumped ~40px),
//         part breaks, armour breaks, guard, a real beast turn, programmatic scroll, swipe + wheel;
//         no tester/redeem box on the duel screen
//   (iii) a round start sets locked (also after a manual unlock, and on returning to a live duel);
//         round end / leaving the duel releases it
//   (iv)  the top difficulty (地獄) is player-chosen on the bench and changes the named numbers:
//         beast HP 230→380, ATK 16→23, part HP ×1.4 (42/64/50→59/90/70), min hit 4→9, loot ×2
//
// Usage:
//   node tests/focus-lock.mjs                        # the repo's index.html, served locally
//   node tests/focus-lock.mjs --file other.html      # any other build (e.g. the pre-fix one, to prove it fails)
//   node tests/focus-lock.mjs --url https://goldenseam.dawnstudio.app/   # the live site
//   --shot out.png saves a 390x844 mid-round locked screenshot.
// FOCUS_LOCK_LIB=/path/dawn-focus-lock.js serves that file in place of the shared Dawn copy.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const LIB_URL = "https://dawnstudio.app/lib/dawn-focus-lock/v1/dawn-focus-lock.js";
const shot = opt("--shot");

let url = opt("--url"), server = null;
if (!url) {
  const file = path.resolve(opt("--file") || path.join(here, "..", "index.html"));
  const root = path.dirname(file);
  server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const f = p === "/" ? file : path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${server.address().port}/`;
}

const fails = [];
const check = (name, ok, detail = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`); if (!ok) fails.push(name); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
if (process.env.FOCUS_LOCK_LIB) {
  const body = fs.readFileSync(process.env.FOCUS_LOCK_LIB, "utf8");
  await ctx.route(LIB_URL, (r) => r.fulfill({ status: 200, contentType: "application/javascript", body }));
}
await ctx.route(/cloudflareinsights|fonts\.(googleapis|gstatic)/, (r) => r.abort());
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

const toBench = () => page.evaluate(() => switchView("bench"));
const enterDuel = async () => {
  await page.evaluate(() => { const b = document.getElementById("toDuelBtn"); b.scrollIntoView({ block: "center" }); });
  await page.tap("#toDuelBtn");
  await page.waitForSelector("#view-duel.active");
  // the view (and coach bar) entrance animation translates the screen; measure only once every animation has settled
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity));
  await page.waitForTimeout(150);
};
const beastNums = () => page.evaluate(() => ({ hp: S.beast.maxHp, atk: S.beast.atk, parts: S.beast.parts.map((p) => p.max), minHit: Math.min(...MOVES.map((m) => Math.max(S.beast.floor || 4, S.beast.atk + m.dmg))), hud: document.getElementById("duelTier").textContent, pill: document.getElementById("beastHpPill").textContent }));

try {
  await page.goto(url, { waitUntil: "load" });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(300);

  // ---------- (iv) difficulty picker on the bench (start screen)
  const picker = await page.$$eval("#diffseg button", (bs) => bs.map((b) => ({ d: b.dataset.diff, on: b.getAttribute("aria-checked"), h: b.getBoundingClientRect().height, txt: b.getAttribute("aria-label") + " | " + b.textContent })));
  check("(iv) difficulty picker has 3 tiers incl. hell, normal preselected", picker.length === 3 && picker.some((p) => p.d === "hell") && picker.find((p) => p.d === "normal")?.on === "true", JSON.stringify(picker.map((p) => p.d + ":" + p.on)));
  check("(iv) difficulty buttons >=44px tall", picker.length === 3 && picker.every((p) => p.h >= 44), picker.map((p) => p.h).join(","));
  check("(iv) top tier named in the game's voice (地獄) and prints its numbers", picker.some((p) => p.d === "hell" && /地獄/.test(p.txt) && /380.*\|.*380/.test(p.txt) && /23.*\|.*23/.test(p.txt)), JSON.stringify(picker.map((p) => p.txt)));
  const vis = await page.evaluate(() => { const b = document.querySelector('#diffseg button[data-diff="hell"]'); if (!b) return null; const r = b.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { top: r.top, bottom: r.bottom, h: r.height, hit: !!hit && b.contains(hit), duel: (() => { const d = document.getElementById("toDuelBtn").getBoundingClientRect(); return d.bottom <= innerHeight; })() }; });
  check("(iv) picker + duel button visible and tappable on the first 390x844 screen", !!vis && vis.hit && vis.h >= 44 && vis.bottom <= 844 && vis.duel, JSON.stringify(vis));

  await enterDuel();
  const normal = await beastNums();
  check("(iv) normal tier keeps the original numbers", normal.hp === 230 && normal.atk === 16 && normal.parts.join() === "42,64,50" && normal.minHit === 13, JSON.stringify(normal));

  await toBench();
  await page.tap('#diffseg button[data-diff="hell"]');
  const hellChecked = await page.$eval('#diffseg button[data-diff="hell"]', (b) => b.getAttribute("aria-checked"));
  check("(iv) picking hell checks it", hellChecked === "true", String(hellChecked));
  check("(iv) chosen difficulty persists", (await page.evaluate(() => localStorage.getItem("jlyj-diff-v1"))) === "hell");
  await enterDuel();
  const hell = await beastNums();
  check("(iv) hell: beast HP 230→380, ATK 16→23 (printed on the HP pill)", hell.hp === 380 && hell.atk === 23 && /380/.test(hell.pill), JSON.stringify(hell));
  check("(iv) hell: part HP ×1.4 (42/64/50 → 59/90/70)", hell.parts.join() === "59,90,70", hell.parts.join());
  check("(iv) hell: the duel header names the tier (地獄)", /地獄/.test(hell.hud), hell.hud);
  const loot = await page.evaluate(() => { S.beast.hp = 0; endDuel(true); return S.lastResult.loot; });
  check("(iv) hell: win loot ×2 (玉屑 6→12, 金縷 3→6)", loot.shard === 12 && loot.thread === 6, JSON.stringify(loot));
  await page.evaluate(() => { localStorage.setItem("jlyj-diff-v1", "normal"); ["goldenseam.save", "goldenseam.save.bak"].forEach((k) => localStorage.removeItem(k)); });
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(300);
  check("(iv) persisted tier is restored on load", (await page.$eval('#diffseg button[data-diff="normal"]', (b) => b.getAttribute("aria-checked"))) === "true");

  // ---------- (iii) round start sets locked
  await enterDuel();
  const t = await page.$("#cockpit .dawn-lock-toggle");
  check("(i) lock toggle mounted on the cockpit (game surface)", !!t);
  if (!t) throw new Error("no toggle — remaining checks need it");
  const st = () => page.$eval("#cockpit .dawn-lock-toggle", (b) => ({ state: b.dataset.state, icon: b.querySelector("svg")?.dataset.state, pressed: b.getAttribute("aria-pressed"), html: document.documentElement.classList.contains("dawn-focus-locked") }));
  const s0 = await st();
  check("(iii) round start auto-locks and the button shows locked", s0.state === "locked" && s0.icon === "locked" && s0.pressed === "true" && s0.html, JSON.stringify(s0));

  // ---------- (i) geometry + icon swap
  const geo = await page.evaluate(() => {
    const b = document.querySelector("#cockpit .dawn-lock-toggle"), a = document.getElementById("cockpit").getBoundingClientRect(), r = b.getBoundingClientRect(), i = b.querySelector("svg").getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const over = (q) => !(r.right <= q.left || q.right <= r.left || r.bottom <= q.top || q.bottom <= r.top);
    const hud = [...document.querySelectorAll("#hudtop .pill"), document.getElementById("intent")].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect());
    return { w: r.width, h: r.height, iw: i.width, ih: i.height, top: r.top - a.top, right: a.right - r.right, onTop: b.contains(hit), overHud: hud.some(over) };
  });
  check("(i) hit area >=44px, icon >=22px", geo.w >= 44 && geo.h >= 44 && geo.iw >= 22 && geo.ih >= 22, JSON.stringify(geo));
  check("(i) sits in the cockpit's top corner and is not covered", geo.top <= 12 && geo.right <= 12 && geo.onTop, JSON.stringify(geo));
  check("(i) toggle does not overlap the HUD pills or the intent banner", !geo.overHud, JSON.stringify(geo));
  await page.tap("#cockpit .dawn-lock-toggle");
  const s1 = await st();
  check("(i) one tap unlocks and the icon swaps to unlocked", s1.state === "unlocked" && s1.icon === "unlocked" && s1.pressed === "false" && !s1.html, JSON.stringify(s1));
  await page.tap("#cockpit .dawn-lock-toggle");
  const s2 = await st();
  check("(i) a second tap locks again and the icon swaps back", s2.state === "locked" && s2.icon === "locked", JSON.stringify(s2));

  await page.tap("#cockpit .dawn-lock-toggle");
  await page.tap("#restartBtn");
  await page.waitForTimeout(200);
  const s3 = await st();
  check("(iii) next round start (restart) re-locks after a manual unlock", s3.state === "locked", JSON.stringify(s3));
  await toBench();
  const s4 = await st();
  check("(iii) leaving the duel releases the lock", s4.state === "unlocked", JSON.stringify(s4));
  await page.evaluate(() => switchView("duel"));
  const s5 = await st();
  check("(iii) returning to a live duel re-locks", s5.state === "locked", JSON.stringify(s5));
  await page.evaluate(() => { S.beast.hp = 0; endDuel(true); });
  const s6 = await st();
  check("(iii) round end releases the lock", s6.state === "unlocked", JSON.stringify(s6));

  // ---------- (ii) while locked nothing scrolls or shifts (fresh save: the coach is still teaching)
  await page.evaluate(() => { localStorage.clear(); });
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(300);
  await enterDuel();
  const box = () => page.evaluate(() => { const c = document.getElementById("cockpit").getBoundingClientRect(), a = document.querySelector("#view-duel .actions").getBoundingClientRect(), l = document.getElementById("log").getBoundingClientRect(); return { top: Math.round(c.top), h: Math.round(c.height), w: Math.round(c.width), act: Math.round(a.top), actH: Math.round(a.height), log: Math.round(l.top), sy: window.scrollY, st: document.scrollingElement.scrollTop, main: document.querySelector("main").scrollTop, view: document.getElementById("view-duel").scrollTop }; });
  const base = await box();
  const same = (b) => b.top === base.top && b.h === base.h && b.w === base.w && b.act === base.act && b.actH === base.actH && b.log === base.log && b.sy === 0 && b.st === 0 && b.main === 0 && b.view === 0;
  const coachVisible = await page.evaluate(() => { const c = document.getElementById("coachDuel"); return !!c && getComputedStyle(c).display !== "none"; });
  check("(ii) setup: the duel coach is on screen at round start (first duel)", coachVisible);
  const steps = [
    ["long log message", () => logLine("<b>" + "縫".repeat(220) + "</b>")],
    ["coach step 2 (aim done)", () => window.__coach("aim")],
    ["coach step 3 (guard done)", () => window.__coach("guard")],
    ["coach finishes mid-round (pre-fix: bar vanished, duel jumped)", () => window.__coach("break")],
    ["a beast part breaks", () => { const p = S.beast.parts[0]; p.hp = 0; p.broken = true; renderDuel(); drawStage(); }],
    ["your armour cracks and one piece breaks", () => { S.hp[0] = 1; S.hp[1] = 0; renderDuel(); }],
    ["guard ward + safe intent", () => { S.guarding = true; spawnWard(); renderDuel(); }],
    ["intent banner hidden then shown", () => { const b = S.beast, m = b.intent; b.intent = null; renderDuel(); b.intent = m; renderDuel(); }],
    ["programmatic page scroll", () => { window.scrollTo(0, 600); document.scrollingElement.scrollTop = 600; }],
  ];
  for (const [name, fn] of steps) {
    await page.evaluate(fn);
    await page.waitForTimeout(450);
    const b = await box();
    check(`(ii) locked: ${name} does not shift the surface`, same(b), same(b) ? "" : JSON.stringify({ base, now: b }));
  }
  // a real exchange: you attack, the beast answers
  await page.evaluate(() => { S.guarding = false; S.hp[0] = slotMaxHp(0); S.hp[1] = slotMaxHp(1); renderDuel(); });
  await page.tap("#atkLight");
  await page.waitForTimeout(1600);
  const e1 = await box();
  check("(ii) locked: a full attack + beast turn does not shift the surface", same(e1), same(e1) ? "" : JSON.stringify({ base, now: e1 }));
  const ck = await page.$eval("#cockpit", (a) => { const r = a.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: ck.x, y: ck.y }] });
  for (let k = 1; k <= 8; k++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: ck.x, y: ck.y - k * 40 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.mouse.wheel(0, 800);
  await page.waitForTimeout(400);
  const g = await box();
  check("(ii) locked: swipe + wheel on the cockpit do not move it", same(g), same(g) ? "" : JSON.stringify({ base, now: g }));
  const guarded = await page.evaluate(() => { const a = document.getElementById("cockpit"), mk = (type) => { const e = new Event(type, { bubbles: true, cancelable: true }); a.dispatchEvent(e); return e.defaultPrevented; }; return { touchmove: mk("touchmove"), wheel: mk("wheel") }; });
  check("(ii) locked: touchmove / wheel on the surface are cancelled", guarded.touchmove && guarded.wheel, JSON.stringify(guarded));
  const css = await page.evaluate(() => ({ ov: getComputedStyle(document.documentElement).overflow, ob: getComputedStyle(document.body).overscrollBehaviorY }));
  check("(ii) locked: page overflow hidden + overscroll none", css.ov === "hidden" && css.ob === "none", JSON.stringify(css));
  const redeem = await page.evaluate(() => { const v = document.getElementById("view-duel").getBoundingClientRect(); return [...document.querySelectorAll("#dawnRedeem,.dawn-redeem,#dawnRedeemInput")].filter((e) => { for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === "none" || s.visibility === "hidden") return false; } const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight; }).length; });
  check("(ii) no tester / redeem box on the duel screen", redeem === 0, String(redeem));
  if (shot) { await page.screenshot({ path: shot }); console.log("screenshot", shot); }
  // the finished coach leaves only at round end
  await page.evaluate(() => { S.beast.hp = 0; endDuel(true); });
  const gone = await page.evaluate(() => getComputedStyle(document.getElementById("coachDuel")).display === "none");
  check("(ii) the finished coach leaves at round end, not mid-round", gone);

  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) {
  check("run completed", false, String((e && e.stack) || e));
} finally {
  await browser.close();
  if (server) server.close();
}
console.log(fails.length ? `\n${fails.length} FAILING` : "\nfocus-lock ok");
process.exit(fails.length ? 1 : 0);
